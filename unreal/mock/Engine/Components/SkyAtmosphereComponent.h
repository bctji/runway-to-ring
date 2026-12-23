// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/SceneComponent.h"

enum class ESkyAtmosphereTransformMode : uint8 { PlanetTopAtAbsoluteWorldOrigin, PlanetTopAtComponentTransform, PlanetCenterAtComponentTransform };

class USkyAtmosphereComponent : public USceneComponent
{
	MOCK_CLASS(USkyAtmosphereComponent, USceneComponent)
	ESkyAtmosphereTransformMode TransformMode = ESkyAtmosphereTransformMode::PlanetTopAtAbsoluteWorldOrigin;
	float BottomRadius = 6360, AtmosphereHeight = 100;   // km
};
