// SpaceplaneShapes.h - the craft's shapes as sections of the engine's meshes, in the materials that tools made for them or, where there
// are none yet, in plain colours. NOT YET COMPILED WITH UNREAL. MIT.
#pragma once

#include "CoreMinimal.h"

#include "Bridge/Shapes.h"

#include <vector>

class UMaterialInstanceDynamic;
class UProceduralMeshComponent;

namespace rtr
{
	// Shapes/<Name> of the plugin's folder, read. False, and a line in the log, where it is not there or is not a craft.
	bool LoadCraft(const TCHAR* Name, std::vector<Shape>* Shapes);

	// A glowing section's material, to be turned up and down as the craft flies.
	struct FGlowing
	{
		FString Name;
		UMaterialInstanceDynamic* Coat = nullptr;
	};

	// Shapes as sections of Mesh. Those that glow are added to Glowing; the mesh keeps their materials alive as long as it lives itself.
	void BuildPart(UProceduralMeshComponent* Mesh, const std::vector<Shape>& Shapes, TArray<FGlowing>& Glowing);
	void BuildPlume(UProceduralMeshComponent* Mesh);

	// Whether Content/Craft has the materials (Content/Python/make_craft.py).
	bool HasPaint();
}
