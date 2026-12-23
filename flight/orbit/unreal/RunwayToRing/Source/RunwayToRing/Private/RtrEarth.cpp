// RtrEarth.cpp - see RtrEarth.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrEarth.h"

#include "Components/DirectionalLightComponent.h"
#include "Components/SceneComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Engine/World.h"
#include "ProceduralMeshComponent.h"

#include "Bridge/Shapes.h"
#include "RtrConvert.h"
#include "RtrShapes.h"
#include "RtrSim.h"

ARtrEarth::ARtrEarth()
{
	PrimaryActorTick.bCanEverTick = false;

	Centre = CreateDefaultSubobject<USceneComponent>(TEXT("Centre"));
	SetRootComponent(Centre);

	// "PlanetCenterAtComponentTransform" puts the atmosphere's planet where this component is, and its sizes are in
	// kilometres. The sphere is the core's, not the 6,360 the component starts with, or the ground would stand in its air.
	Air = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("Air"));
	Air->SetupAttachment(Centre);
	Air->TransformMode = ESkyAtmosphereTransformMode::PlanetCenterAtComponentTransform;
	Air->BottomRadius = static_cast<float>(rtr::EARTH_M / 1000.0);
	Air->AtmosphereHeight = 100.0f;

	Sun = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Sun"));
	Sun->SetupAttachment(Centre);
	Sun->SetMobility(EComponentMobility::Movable);
	Sun->SetUsingAbsoluteLocation(true);
	Sun->SetUsingAbsoluteRotation(true);
	Sun->SetIntensity(10.0f);
	Sun->SetAtmosphereSunLight(true);
	// Without this the light on things is worked out as if they were at the planet's top, the point under our origin's
	// zenith: at midnight there, a craft in the Sun on the far side would be dark. The guide asks for it in space.
	Sun->bPerPixelAtmosphereTransmittance = true;

	Sky = CreateDefaultSubobject<USkyLightComponent>(TEXT("Sky"));
	Sky->SetupAttachment(Centre);
	Sky->SetMobility(EComponentMobility::Movable);
	Sky->bRealTimeCapture = true;   // the sky's own light on the craft, blue on the runway and next to none in orbit

	Ground = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Ground"));
	Field = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Field"));
	Moon = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Moon"));
	for (UProceduralMeshComponent* Each : {Ground.Get(), Field.Get(), Moon.Get()})
	{
		Each->SetupAttachment(Centre);
		Each->SetUsingAbsoluteLocation(true);
		Each->SetUsingAbsoluteRotation(true);
		Each->SetCastShadow(false);
	}
}

void ARtrEarth::BeginPlay()
{
	Super::BeginPlay();

	if (bMadeByCode)
	{
		rtr::Build(Ground, {rtr::groundShape()});
		rtr::Build(Field, rtr::runwayShapes());
		rtr::Build(Moon, {rtr::ballShape(rtr::MOON_M)});
	}
	Lines = rtr::fieldLines();

	if (URtrSim* Sim = URtrSim::Of(this))
	{
		Sim->OnPicture().AddUObject(this, &ARtrEarth::Draw);
	}
}

void ARtrEarth::Draw(const rtr::Picture& Picture)
{
	const auto Put = [](USceneComponent* What, const rtr::Pose& At)
	{
		What->SetWorldLocationAndRotation(rtr::ToUnreal(At.at), rtr::ToUnreal(At.turn), false, nullptr, ETeleportType::None);
	};
	SetActorLocationAndRotation(rtr::ToUnreal(Picture.earthCentre), FQuat(0.0, 0.0, 0.0, 1.0), false, nullptr, ETeleportType::None);
	Put(Ground, Picture.ground);
	Put(Field, rtr::Pose{Picture.field, rtr::Quat{}});
	Put(Moon, Picture.moon);
	Put(Sun, rtr::Pose{Picture.field, Picture.sunlight});

	for (UProceduralMeshComponent* Each : {Ground.Get(), Field.Get(), Moon.Get()})
	{
		Each->SetVisibility(bMadeByCode, false);
	}
	if (Picture.sketch && Picture.height < 2.0e5)
	{
		rtr::Sketch(GetWorld(), Lines, rtr::ToUnreal(Picture.field), FQuat(0.0, 0.0, 0.0, 1.0));
	}
}
