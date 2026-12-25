// SpaceplaneSubsystem.cpp - see SpaceplaneSubsystem.h. NOT YET COMPILED WITH UNREAL. MIT.

#include "SpaceplaneSubsystem.h"

#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "HAL/IConsoleManager.h"

#include "Bridge/Maths.h"
#include "RtrConvert.h"
#include "SpaceplaneLog.h"

#include <cmath>

#include "Quiet.h"

USpaceplaneSubsystem* USpaceplaneSubsystem::Of(const UObject* Someone)
{
	const UWorld* World = Someone ? Someone->GetWorld() : nullptr;
	return World ? World->GetSubsystem<USpaceplaneSubsystem>() : nullptr;
}

bool USpaceplaneSubsystem::DoesSupportWorldType(const EWorldType::Type WorldType) const
{
	return WorldType == EWorldType::Game || WorldType == EWorldType::PIE;
}

void USpaceplaneSubsystem::Deinitialize()
{
	End();
	Super::Deinitialize();
}

void USpaceplaneSubsystem::SetEarth(const FSpaceplaneEarth& InEarth)
{
	Earth = InEarth;
}

ASpaceplane* USpaceplaneSubsystem::Ready()
{
	if (!IsValid(Craft))
	{
		FActorSpawnParameters How;
		How.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		Craft = GetWorld() ? GetWorld()->SpawnActor<ASpaceplane>(ASpaceplane::StaticClass(), FTransform::Identity, How) : nullptr;
	}
	return Craft;
}

bool USpaceplaneSubsystem::Begin(double Latitude, double Longitude, double Heading, double Height, double Speed)
{
	ASpaceplane* Plane = Ready();
	if (!Plane)
	{
		UE_LOG(LogSpaceplane, Error, TEXT("The craft could not be spawned"));
		return false;
	}
	Plane->SetEarth(Earth);   // with nothing in it, the craft takes the world for a map about its start
	if (!Plane->Fly(Latitude, Longitude, Heading, Height, Speed))
	{
		UE_LOG(LogSpaceplane, Error, TEXT("It does not fly: %s"), *Plane->GetWhyNot());
		return false;
	}
	return true;
}

bool USpaceplaneSubsystem::BeginHere()
{
	const APlayerController* Player = GetWorld() ? GetWorld()->GetFirstPlayerController() : nullptr;
	if (!Player)
	{
		return false;
	}
	FVector Eye;
	FRotator Look;
	Player->GetPlayerViewPoint(Eye, Look);
	if (!Earth.IsWhole())
	{
		Earth = FSpaceplaneEarth::Map(46.5, 8.0);   // somewhere: what matters is that the level is this map from now on
	}
	const FVector At = Earth.Where(Eye);
	const FTransform Level = Earth.Place(At.X, At.Y, At.Z);
	const FVector Ahead = Level.GetRotation().UnrotateVector(Look.Quaternion().RotateVector(FVector(1.0, 0.0, 0.0)));   // X east, Y south
	const double Heading = std::atan2(Ahead.X, -Ahead.Y) / rtr::RAD;
	ASpaceplane* Plane = Ready();
	if (!Plane)
	{
		return false;
	}
	Plane->SetEarth(Earth);
	const double Floor = Plane->GroundAt(At.X, At.Y);
	return Begin(At.X, At.Y, Heading, FMath::Max(At.Z, Floor + 300.0), 220.0);
}

void USpaceplaneSubsystem::End()
{
	if (IsValid(Craft))
	{
		Craft->Leave();
	}
}

bool USpaceplaneSubsystem::IsFlying() const
{
	return IsValid(Craft) && Craft->IsFlying();
}

// ---- the console ----

static void SpaceplaneFly(const TArray<FString>& Args, UWorld* World)
{
	USpaceplaneSubsystem* Door = World ? World->GetSubsystem<USpaceplaneSubsystem>() : nullptr;
	if (!Door)
	{
		UE_LOG(LogSpaceplane, Error, TEXT("Spaceplane.Fly wants a game that is being played"));
		return;
	}
	if (Args.Num() == 0)
	{
		Door->BeginHere();
		return;
	}
	if (Args.Num() != 5)
	{
		UE_LOG(LogSpaceplane, Error, TEXT("Spaceplane.Fly, or Spaceplane.Fly latitude longitude heading height speed (degrees, m over the sea, m/s)"));
		return;
	}
	Door->Begin(FCString::Atod(*Args[0]), FCString::Atod(*Args[1]), FCString::Atod(*Args[2]), FCString::Atod(*Args[3]), FCString::Atod(*Args[4]));
}

static void SpaceplaneLeave(const TArray<FString>& Args, UWorld* World)
{
	if (USpaceplaneSubsystem* Door = World ? World->GetSubsystem<USpaceplaneSubsystem>() : nullptr)
	{
		Door->End();
	}
}

static FAutoConsoleCommandWithWorldAndArgs GSpaceplaneFly(
	TEXT("Spaceplane.Fly"), TEXT("The spaceplane, from where you look, or from: latitude longitude heading height speed (degrees, m over the sea, m/s). Escape leaves it."),
	FConsoleCommandWithWorldAndArgsDelegate::CreateStatic(&SpaceplaneFly), ECVF_Default);

static FAutoConsoleCommandWithWorldAndArgs GSpaceplaneLeave(
	TEXT("Spaceplane.Leave"), TEXT("Leaves the spaceplane, and gives back the eye and the keys."),
	FConsoleCommandWithWorldAndArgsDelegate::CreateStatic(&SpaceplaneLeave), ECVF_Default);
