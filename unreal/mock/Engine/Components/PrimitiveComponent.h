// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/SceneComponent.h"
#include "Engine/EngineTypes.h"

class UMaterialInterface;

class UPrimitiveComponent : public USceneComponent
{
	MOCK_CLASS(UPrimitiveComponent, USceneComponent)
	void SetCastShadow(bool NewCastShadow) { bCastShadow = NewCastShadow; }
	virtual void SetMaterial(int32 ElementIndex, UMaterialInterface* Material)
	{
		check(ElementIndex >= 0 && Material);
		if (Materials.Num() <= ElementIndex) Materials.SetNumUninitialized(ElementIndex + 1);
		Materials[ElementIndex] = Material;
	}

	virtual UMaterialInterface* GetMaterial(int32 ElementIndex) const { return Materials.IsValidIndex(ElementIndex) ? Materials[ElementIndex] : nullptr; }
	virtual void SetCollisionEnabled(ECollisionEnabled::Type NewType) { MockCollides = NewType; }
	ECollisionEnabled::Type MockCollides = ECollisionEnabled::QueryAndPhysics;

	bool bCastShadow = true;
	TArray<UMaterialInterface*> Materials;
};
