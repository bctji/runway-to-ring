// RtrCraft.cpp - see RtrCraft.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrCraft.h"

#include "Camera/CameraComponent.h"
#include "Components/SceneComponent.h"
#include "Engine/World.h"
#include "ProceduralMeshComponent.h"

#include "Bridge/Shapes.h"
#include "RtrConvert.h"
#include "RtrEffects.h"
#include "RtrShapes.h"
#include "RtrSim.h"

#include <string>

ARtrCraft::ARtrCraft()
{
	PrimaryActorTick.bCanEverTick = false;   // it is drawn when there is a Picture, not when it is ticked

	Body = CreateDefaultSubobject<USceneComponent>(TEXT("Body"));
	SetRootComponent(Body);
	Hull = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Hull"));
	Hull->SetupAttachment(Body);
	Gear = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Gear"));
	Gear->SetupAttachment(Body);
	Doors = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Doors"));
	Doors->SetupAttachment(Body);
	LeftPlume = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("LeftPlume"));
	LeftPlume->SetupAttachment(Body);
	RightPlume = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("RightPlume"));
	RightPlume->SetupAttachment(Body);
	Effects = CreateDefaultSubobject<URtrEffects>(TEXT("Effects"));
	Effects->SetupAttachment(Body);

	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(Body);
	Camera->SetUsingAbsoluteLocation(true);
	Camera->SetUsingAbsoluteRotation(true);
	Camera->bUsePawnControlRotation = false;   // the desk turns it
	Camera->SetFieldOfView(90.0f);             // across; the page's 60 degrees upright, on a 16:9 screen, is 91.5

	// The sun is set to 10 lux (RtrEarth.cpp), and the eye may open and close only as far as such a sun asks: left to
	// itself it would open for the black of space until the craft was white. In EV100, chosen: a white face in that sun
	// comes to about 4.
	Camera->PostProcessSettings.bOverride_AutoExposureMinBrightness = true;
	Camera->PostProcessSettings.AutoExposureMinBrightness = 1.0f;
	Camera->PostProcessSettings.bOverride_AutoExposureMaxBrightness = true;
	Camera->PostProcessSettings.AutoExposureMaxBrightness = 5.0f;
	// Off until the eye and the craft are seen to go together: what goes 7 km/s past the other smears.
	Camera->PostProcessSettings.bOverride_MotionBlurAmount = true;
	Camera->PostProcessSettings.MotionBlurAmount = 0.0f;

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;
}

void ARtrCraft::BeginPlay()
{
	Super::BeginPlay();

	if (bMadeByCode)
	{
		std::vector<rtr::Shape> HullShapes, GearShapes, DoorShapes;
		if (!rtr::Load(TEXT("craft.glb"), &HullShapes) || !rtr::Load(TEXT("gear.glb"), &GearShapes))
		{
			HullShapes.clear();
			GearShapes.clear();
			for (const rtr::Shape& Each : rtr::plainCraft())
			{
				(Each.name == "gear" || Each.name == "tyres" ? GearShapes : HullShapes).push_back(Each);
			}
		}
		else
		{
			rtr::Load(TEXT("doors.glb"), &DoorShapes);
		}
		rtr::Build(Hull, HullShapes);
		rtr::Build(Gear, GearShapes);
		rtr::Build(Doors, DoorShapes);
		rtr::BuildGlowing(LeftPlume, rtr::coneShape(), rtr::Vec3{0.55, 0.75, 1.0});
		rtr::BuildGlowing(RightPlume, rtr::coneShape(), rtr::Vec3{0.55, 0.75, 1.0});
	}
	Lines = rtr::craftLines();

	if (URtrSim* Sim = URtrSim::Of(this))
	{
		Sim->OnPicture().AddUObject(this, &ARtrCraft::Draw);
	}
}

void ARtrCraft::Draw(const rtr::Picture& Picture)
{
	SetActorLocationAndRotation(rtr::ToUnreal(Picture.craft.at), rtr::ToUnreal(Picture.craft.turn), false, nullptr, ETeleportType::None);
	Camera->SetWorldLocationAndRotation(rtr::ToUnreal(Picture.camera.at), rtr::ToUnreal(Picture.camera.turn), false, nullptr, ETeleportType::None);

	const bool bCode = bMadeByCode && Picture.craftShown;
	Hull->SetVisibility(bCode, false);
	Gear->SetVisibility(bCode && Picture.gearDown, false);
	Doors->SetVisibility(bCode && !Picture.gearDown, false);

	const bool bLit = bCode && Picture.plume.throttle > 0.01;
	for (int32 Side = -1; Side <= 1; Side += 2)
	{
		UProceduralMeshComponent* Plume = Side < 0 ? LeftPlume : RightPlume;
		Plume->SetVisibility(bLit, false);
		if (bLit)
		{
			const rtr::PlumePlace Place = rtr::plumePlace(Picture.plume, Side);
			Plume->SetRelativeLocationAndRotation(rtr::ToUnreal(Place.at.at), rtr::ToUnreal(Place.at.turn), false, nullptr, ETeleportType::None);
			Plume->SetRelativeScale3D(rtr::ToUnreal(Place.stretch));
		}
	}
	// the particles' plume starts between the bells, and blows the same way
	const rtr::PlumePlace Middle = rtr::plumePlace(Picture.plume, 0);
	Effects->SetRelativeLocationAndRotation(rtr::ToUnreal(Middle.at.at), rtr::ToUnreal(Middle.at.turn), false, nullptr, ETeleportType::None);
	Effects->Draw(Picture);

	if (Picture.sketch && Picture.craftShown)
	{
		rtr::Sketch(GetWorld(), Lines, rtr::ToUnreal(Picture.craft.at), rtr::ToUnreal(Picture.craft.turn));
	}
}
