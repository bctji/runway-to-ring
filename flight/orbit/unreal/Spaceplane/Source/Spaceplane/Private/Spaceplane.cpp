// Spaceplane.cpp - see Spaceplane.h. NOT YET COMPILED WITH UNREAL. MIT.

#include "Spaceplane.h"

#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "CollisionQueryParams.h"
#include "Components/SceneComponent.h"
#include "Engine/EngineTypes.h"
#include "Engine/GameViewportClient.h"
#include "Engine/HitResult.h"
#include "Engine/World.h"
#include "Framework/Application/SlateApplication.h"
#include "GameFramework/PlayerController.h"
#include "HAL/Runnable.h"
#include "HAL/RunnableThread.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"
#include "Widgets/SWidget.h"

#include "Bridge/Earth.h"
#include "Bridge/Effects.h"
#include "Bridge/Rig.h"
#include "Bridge/Shapes.h"
#include "RtrConvert.h"
#include "SSpaceplaneDisplay.h"
#include "SpaceplaneInput.h"
#include "SpaceplaneLog.h"
#include "SpaceplaneShapes.h"

#include <cmath>
#include <string>

#include "Quiet.h"

// ---- the core's thread ----

class FSpaceplaneThread : public FRunnable
{
public:
	explicit FSpaceplaneThread(rtr::Link* InLink) : Link(InLink)
	{
	}

	bool Begin()
	{
		// A deep call of the core was measured to use 57 KB of its stack: 512 KB is plenty
		Thread = FRunnableThread::Create(this, TEXT("SpaceplaneCore"), 512 * 1024, TPri_Normal, FGenericPlatformAffinity::GetNoAffinityMask(), EThreadCreateFlags::None);
		return Thread != nullptr;
	}

	void End()
	{
		if (Thread)
		{
			Thread->Kill(true);
			delete Thread;
			Thread = nullptr;
		}
	}

	virtual uint32 Run() override
	{
		Link->run();
		return 0;
	}

	virtual void Stop() override
	{
		Link->close();
	}

private:
	rtr::Link* Link;
	FRunnableThread* Thread = nullptr;
};

// ---- the craft ----

namespace
{
	rtr::Pose FromTransform(const FTransform& Transform)
	{
		const FVector At = Transform.GetLocation();
		const FQuat Turn = Transform.GetRotation();
		return rtr::Pose{rtr::Vec3{At.X, At.Y, At.Z}, rtr::Quat{Turn.W, Turn.X, Turn.Y, Turn.Z}};
	}

	constexpr double EyeOverGround = 2.0;   // m: the eye is not let lower than this over the host's ground
}

ASpaceplane::ASpaceplane()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.bStartWithTickEnabled = false;   // it costs nothing while it is not flown
	AutoPossessPlayer = EAutoReceiveInput::Disabled;
	AutoPossessAI = EAutoPossessAI::Disabled;

	Body = CreateDefaultSubobject<USceneComponent>(TEXT("Body"));
	SetRootComponent(Body);
	for (int32 Bone = 0; Bone < rtr::BONES; ++Bone)
	{
		UProceduralMeshComponent* Part = CreateDefaultSubobject<UProceduralMeshComponent>(FName(*FString::Printf(TEXT("Part_%s"), *rtr::ToText(rtr::boneName(Bone)))));
		Part->SetupAttachment(Body);
		Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);   // the ground is the core's to feel; nothing of the host's is pushed about
		Parts.Add(Part);
	}
	LeftPlume = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("LeftPlume"));
	LeftPlume->SetupAttachment(Body);
	LeftPlume->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	RightPlume = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("RightPlume"));
	RightPlume->SetupAttachment(Body);
	RightPlume->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(Body);
	Camera->SetUsingAbsoluteLocation(true);
	Camera->SetUsingAbsoluteRotation(true);
	Camera->bUsePawnControlRotation = false;
	// The lens is from side to side whatever the screen's shape, for the display is laid out by that. These two are from memory: the page of
	// UCameraComponent was not read as far as them.
	Camera->bOverrideAspectRatioAxisConstraint = true;
	Camera->AspectRatioAxisConstraint = EAspectRatioAxisConstraint::AspectRatio_MaintainXFOV;

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;
}

void ASpaceplane::Build()
{
	if (bBuilt)
	{
		return;
	}
	bBuilt = true;
	std::vector<rtr::Shape> Shapes;
	if (!rtr::LoadCraft(TEXT("craft.glb"), &Shapes))
	{
		Shapes = rtr::plainCraft();
	}
	std::vector<std::vector<rtr::Shape>> ByBone(static_cast<size_t>(rtr::BONES));
	for (const rtr::Shape& Each : Shapes)
	{
		const int Bone = rtr::boneNamed(Each.node.c_str());
		ByBone[static_cast<size_t>(Bone >= 0 ? Bone : 0)].push_back(Each);   // what moves with nothing goes with the body
	}
	TArray<rtr::FGlowing> Glowing;
	for (int32 Bone = 0; Bone < Parts.Num(); ++Bone)
	{
		rtr::BuildPart(Parts[Bone], ByBone[static_cast<size_t>(Bone)], Glowing);
	}
	for (const rtr::FGlowing& Each : Glowing)
	{
		FGlow Glow;
		Glow.Name = TCHAR_TO_UTF8(*Each.Name);
		Glow.Coat = Each.Coat;
		Glows.Add(Glow);
	}
	rtr::BuildPlume(LeftPlume);
	rtr::BuildPlume(RightPlume);
	UE_LOG(LogSpaceplane, Log, TEXT("The craft is made, %s"), rtr::HasPaint() ? TEXT("in its paint") : TEXT("in plain colours: Content/Python/make_craft.py, run in the editor once, makes its paint"));
}

bool ASpaceplane::Fly(double Latitude, double Longitude, double Heading, double Height, double Speed)
{
	Leave();
	WhyNot.Empty();
	for (const double Each : {Latitude, Longitude, Heading, Height, Speed})
	{
		if (!FMath::IsFinite(Each))
		{
			WhyNot = TEXT("a number that is none");
			return false;
		}
	}
	if (!GetWorld() || !GetWorld()->GetFirstPlayerController())
	{
		WhyNot = TEXT("there is nobody here to fly it: no player's controller");
		return false;
	}
	if (!Earth.IsWhole())
	{
		Earth = FSpaceplaneEarth::Map(Latitude, Longitude);
	}
	Build();
	Where.lat = Latitude;
	Where.lon = Longitude;
	Where.hdg = Heading;
	Where.height = Height;
	Where.speed = Speed;
	Where.prop = FMath::Clamp(Propellant, 0.0, 30000.0);
	Ground = std::make_unique<rtr::Ground>();
	State = EState::Asking;
	SetActorTickEnabled(true);
	return true;
}

void ASpaceplane::Refuse(const FString& Why)
{
	WhyNot = Why;
	UE_LOG(LogSpaceplane, Error, TEXT("It does not fly: %s"), *Why);
	Leave();
}

// The core is a process's own, and one flight at a time has it. Until its thread runs, this one may speak to it.
bool ASpaceplane::TakeOff()
{
	std::string Why;
	std::unique_ptr<rtr::Flight> Flight = rtr::Flight::claim(&Why);
	if (!Flight)
	{
		Refuse(rtr::ToText(Why));
		return false;
	}
	UE_LOG(LogSpaceplane, Log, TEXT("The core is ours. Its first minute, flown by this build of it, ends with hash %08x: Flight/README.md says what it should be"), Flight->build());
	oc_ground_by(&rtr::Ground::height, Ground.get(), rtr::Ground::HIGHEST);
	Link = std::make_unique<rtr::Link>(std::move(Flight), true);
	Thread = new FSpaceplaneThread(Link.get());
	if (!Thread->Begin())
	{
		Refuse(TEXT("there is no thread to be had for the core"));
		return false;
	}
	rtr::Options Options;
	Options.guest = true;
	Options.place = Where;
	Options.still = rtr::Still::Craft;
	Options.sketch = false;
	Desk = std::make_unique<rtr::Desk>(Link.get(), Options);
	Ups = Downs = 0;
	State = EState::Flying;
	return true;
}

void ASpaceplane::TakeOver()
{
	bTaken = true;
	UWorld* World = GetWorld();
	Player = World ? World->GetFirstPlayerController() : nullptr;
	if (Player.IsValid())
	{
		SeenBefore = Player->GetViewTarget();
		bCursorBefore = Player->bShowMouseCursor;
		Player->SetViewTarget(this, FViewTargetTransitionParams());
		Player->SetShowMouseCursor(false);
	}
	if (FSlateApplication::IsInitialized())
	{
		Input = MakeShared<FSpaceplaneInput>();
		FSlateApplication::Get().RegisterInputPreProcessor(Input);
	}
	if (UGameViewportClient* Picture = World ? World->GetGameViewport() : nullptr)
	{
		SAssignNew(Display, SSpaceplaneDisplay);
		Picture->AddViewportWidgetContent(Display.ToSharedRef(), 100);
	}
}

void ASpaceplane::HandBack()
{
	if (Input.IsValid() && FSlateApplication::IsInitialized())
	{
		FSlateApplication::Get().UnregisterInputPreProcessor(Input);
	}
	Input.Reset();
	UWorld* World = GetWorld();
	if (Display.IsValid() && World && World->GetGameViewport())
	{
		World->GetGameViewport()->RemoveViewportWidgetContent(Display.ToSharedRef());
	}
	Display.Reset();
	if (Player.IsValid())
	{
		// what was looked at before, or, should it be gone by now, whatever the player's controller would look at by itself
		AActor* Before = SeenBefore.Get();
		if (!Before)
		{
			Before = Player->GetPawn() ? static_cast<AActor*>(Player->GetPawn()) : static_cast<AActor*>(Player.Get());
		}
		if (Player->GetViewTarget() == this)   // somebody may have taken the eye since
		{
			Player->SetViewTarget(Before, FViewTargetTransitionParams());
		}
		Player->SetShowMouseCursor(bCursorBefore);
	}
	Player.Reset();
	SeenBefore.Reset();
}

void ASpaceplane::Leave()
{
	if (State == EState::Away)
	{
		return;
	}
	const bool bFlew = bTaken;
	State = EState::Away;
	bTaken = false;
	if (bFlew)
	{
		HandBack();
	}
	Desk.reset();
	if (Link)
	{
		Link->close();
	}
	if (Thread)   // before the Link it runs on
	{
		Thread->End();
		delete Thread;
		Thread = nullptr;
	}
	Link.reset();
	oc_ground_by(nullptr, nullptr, 0.0);
	Ground.reset();
	SetActorTickEnabled(false);
	SetActorHiddenInGame(true);
	if (bFlew)
	{
		OnLeft.Broadcast();
	}
}

void ASpaceplane::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
	Leave();
	Super::EndPlay(EndPlayReason);
}

FVector ASpaceplane::GetPlace() const
{
	if (!Desk || !Desk->picture().ready)
	{
		return FVector(Where.lat, Where.lon, Where.height);
	}
	const rtr::Where& At = Desk->picture().where;
	return FVector(At.lat, At.lon, At.height);
}

// ---- the ground ----

double ASpaceplane::GroundAt(double Latitude, double Longitude) const
{
	if (Earth.Ground)
	{
		return Earth.Ground(Latitude, Longitude);
	}
	const UWorld* World = GetWorld();
	if (!World)
	{
		return 0.0;
	}
	const FVector Top = Earth.Place(Latitude, Longitude, rtr::Ground::HIGHEST).GetLocation(), Bottom = Earth.Place(Latitude, Longitude, -500.0).GetLocation();
	FHitResult Hit;
	FCollisionQueryParams Params;
	Params.AddIgnoredActor(this);
	if (!World->LineTraceSingleByObjectType(Hit, Top, Bottom, FCollisionObjectQueryParams(ECollisionChannel::ECC_WorldStatic), Params))
	{
		return 0.0;
	}
	return Earth.Where(Hit.ImpactPoint).Z;
}

void ASpaceplane::ServeGround(double Latitude, double Longitude, double Height, int32 Budget)
{
	Ground->about(Latitude, Longitude, Height);
	Spots.resize(static_cast<size_t>(FMath::Max(1, Budget)));
	Heights.resize(Spots.size());
	const int32 Count = Ground->wanted(Spots.data(), static_cast<int>(Spots.size()));
	for (int32 Spot = 0; Spot < Count; ++Spot)
	{
		Heights[Spot] = GroundAt(Spots[Spot].lat, Spots[Spot].lon);
	}
	Ground->told(Heights.data(), Count);
}

// ---- a frame ----

void ASpaceplane::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);
	if (State == EState::Asking)
	{
		// eighty-seven thousand places before it begins: a second or so of frames, and the host's picture goes on meanwhile
		ServeGround(Where.lat, Where.lon, Where.height, 2000);
		if (Ground->ready())
		{
			TakeOff();
		}
		return;
	}
	if (State != EState::Flying)
	{
		return;
	}
	rtr::Sticks Sticks;
	if (Input.IsValid())
	{
		if (Input->bWantsOut)
		{
			Leave();
			return;
		}
		Sticks = Input->Fingers.read(MouseTurn);
		for (const rtr::Press Each : Input->Pressed)
		{
			Desk->press(Each);
		}
		Input->Pressed.Reset();
	}
	const rtr::Picture& Picture = Desk->frame(DeltaTime, Sticks);
	if (Picture.refused)
	{
		Refuse(TEXT("it cannot begin there: under the ground or within 20 m of it, or too slow to be held up at that height"));
		return;
	}
	if (!Picture.ready)
	{
		return;
	}
	if (!bTaken)   // until there is a picture of ours the host's is not taken away
	{
		TakeOver();
		SetActorHiddenInGame(false);
		Draw(Picture);
		OnBegun.Broadcast();
	}
	else
	{
		Draw(Picture);
	}
	ServeGround(Picture.where.lat, Picture.where.lon, Picture.where.height, GroundPlacesAFrame);

	const rtr::Snapshot& Now = Desk->last().now;
	const int32 Up = static_cast<int32>(Now.boom[OC_BOOM_CROSSINGS]), Down = static_cast<int32>(Now.boom[OC_BOOM_DOWNS]);
	if (Up > Ups || Down > Downs)
	{
		OnMachOne.Broadcast(Up > Ups, Now.boom[OC_BOOM_CROSS_TAS], Now.boom[OC_BOOM_CROSS_ALT]);
	}
	Ups = Up;   // a flight begun again counts from nought
	Downs = Down;
	OnDrawn.Broadcast(Picture, Now);
}

// The desk's world laid on the host's: its level frame at the craft on the host's there, and all else with it.
void ASpaceplane::Draw(const rtr::Picture& Picture)
{
	const rtr::Pose Host = FromTransform(Earth.Place(Picture.where.lat, Picture.where.lon, Picture.where.height));
	const rtr::Pose Craft = rtr::laid(Picture.craft, Picture.level, Host);
	rtr::Pose Eye = rtr::laid(Picture.camera, Picture.level, Host);

	SetActorLocationAndRotation(rtr::ToUnreal(Craft.at), rtr::ToUnreal(Craft.turn), false, nullptr, ETeleportType::None);
	if (Picture.view != rtr::View::Cockpit)
	{
		// the desk keeps the eye over the sea; the host's ground is the host's to ask
		const FVector At = Earth.Where(rtr::ToUnreal(Eye.at));
		const double Low = GroundAt(At.X, At.Y) + EyeOverGround - At.Z;
		if (Low > 0.0)
		{
			const FVector Raised = Earth.Place(At.X, At.Y, At.Z + Low).GetLocation();
			Eye.at = rtr::Vec3{Raised.X, Raised.Y, Raised.Z};
		}
	}
	Camera->SetWorldLocationAndRotation(rtr::ToUnreal(Eye.at), rtr::ToUnreal(Eye.turn), false, nullptr, ETeleportType::None);
	if (Lens != Camera->FieldOfView)
	{
		Camera->SetFieldOfView(Lens);
	}

	const bool bInside = Picture.view == rtr::View::Cockpit;
	const int Pilot = rtr::boneNamed("pilot");
	for (int32 Bone = 0; Bone < Parts.Num() && Bone < rtr::BONES; ++Bone)
	{
		Parts[Bone]->SetVisibility(!(bInside && Bone == Pilot), false);   // nobody sees their own head
		Parts[Bone]->SetRelativeLocationAndRotation(rtr::ToUnreal(Picture.bones[Bone].at), rtr::ToUnreal(Picture.bones[Bone].turn), false, nullptr, ETeleportType::None);
	}
	for (const FGlow& Each : Glows)
	{
		if (UMaterialInstanceDynamic* Coat = Each.Coat.Get())
		{
			const rtr::Glow Glow = rtr::glowOf(Each.Name, Picture.plume.throttle, Picture.actuators.swivel, Picture.gearDown, Picture.brakes, Night);
			Coat->SetScalarParameterValue(TEXT("Bright"), static_cast<float>(Glow.bright));
			Coat->SetVectorParameterValue(TEXT("Tint"), rtr::ToColour(Glow.tint));
		}
	}

	const bool bLit = Picture.plume.throttle > 0.01;
	for (int32 Side = 0; Side < 2; ++Side)
	{
		UProceduralMeshComponent* Plume = Side == 0 ? LeftPlume : RightPlume;
		const rtr::PlumePlace& At = Picture.plumes[Side];
		Plume->SetVisibility(bLit, false);
		Plume->SetRelativeLocationAndRotation(rtr::ToUnreal(At.at.at), rtr::ToUnreal(At.at.turn), false, nullptr, ETeleportType::None);
		Plume->SetRelativeScale3D(rtr::ToUnreal(At.stretch));
		if (UMaterialInstanceDynamic* Fire = Cast<UMaterialInstanceDynamic>(Plume->GetMaterial(0)))
		{
			Fire->SetScalarParameterValue(TEXT("Throttle"), static_cast<float>(Picture.plume.throttle));
			Fire->SetScalarParameterValue(TEXT("Diamonds"), static_cast<float>(Picture.plume.diamonds));
			Fire->SetScalarParameterValue(TEXT("Spacing"), static_cast<float>(Picture.plume.length > 0.0 ? Picture.plume.spacing / Picture.plume.length : 0.0));
			Fire->SetScalarParameterValue(TEXT("Vacuum"), static_cast<float>(Picture.plume.vacuum));
		}
	}

	if (Display.IsValid())
	{
		const FVector2D Size = Display->Size();
		rtr::Screen Screen;
		Screen.wide = Size.X > 1.0 ? Size.X : 1920.0;
		Screen.tall = Size.Y > 1.0 ? Size.Y : 1080.0;
		Screen.across = Lens;
		rtr::layOut(Picture, Screen, &Display->Drawn);
	}
	if (Picture.cut && Player.IsValid() && Player->PlayerCameraManager)
	{
		Player->PlayerCameraManager->SetGameCameraCutThisFrame();   // what the engine blends over frames must not be blended over a jump
	}
}
