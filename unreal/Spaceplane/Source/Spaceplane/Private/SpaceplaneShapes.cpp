// SpaceplaneShapes.cpp - see SpaceplaneShapes.h. NOT YET COMPILED WITH UNREAL. MIT.

#include "SpaceplaneShapes.h"

#include "Engine/Engine.h"
#include "HAL/FileManager.h"
#include "HAL/IConsoleManager.h"
#include "Interfaces/IPluginManager.h"
#include "Materials/Material.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "UObject/UObjectGlobals.h"

#include "RtrConvert.h"
#include "SpaceplaneLog.h"

#include <string>

#include "Quiet.h"

// The bridge winds its triangles so that cross(b - a, c - a) points out of the face. The engine takes the other side for the front:
// "cross product of consecutive face vertices opposes the stored normal direction (DirectX / UE renderer convention)",
// https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Plugins/RigLogicModule/EFaceWindingOrder?application_version=5.8
// So each shape is turned over as it is handed to the engine. If the craft looks hollow all the same, its far side seen through its near
// one: Spaceplane.Flip 1, and begin again.
static TAutoConsoleVariable<int32> CVarSpaceplaneFlip(
	TEXT("Spaceplane.Flip"), 0,
	TEXT("1: the craft's faces are handed over the other way round. For an engine found to draw their backs. Read when the craft is made."),
	ECVF_Default);

namespace
{
	// The material the engine's own basic shapes wear; that it has a colour called "Color" is from a post on Epic's forum, not from a page.
	const TCHAR* const PlainPath = TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial");

	UMaterialInterface* Asset(const FString& Name)
	{
		const FString Path = FString::Printf(TEXT("/Spaceplane/Craft/%s.%s"), *Name, *Name);
		// The names are string views in 5.8, and a view is not made from a nullptr: https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/CoreUObject/LoadObject?application_version=5.8
		return LoadObject<UMaterialInterface>(nullptr, *Path, FStringView(), LOAD_NoWarn | LOAD_Quiet);
	}

	// The material each kind of surface wears (tools/craft/craft.mjs has the kinds; Content/Python/make_craft.py makes them)
	FString MaterialFor(const FString& Kind)
	{
		if (Kind == TEXT("skin") || Kind == TEXT("glass") || Kind == TEXT("screens"))
		{
			return FString(TEXT("M_Spaceplane_")) + Kind;
		}
		return Kind.StartsWith(TEXT("glow_")) ? FString(TEXT("M_Spaceplane_glow")) : FString(TEXT("M_Spaceplane_works"));
	}

	void Section(UProceduralMeshComponent* Mesh, int32 Index, const rtr::Shape& Given, const FLinearColor& Colour)
	{
		rtr::Shape Shape = Given;
		if (CVarSpaceplaneFlip.GetValueOnGameThread() == 0)
		{
			rtr::turnOut(&Shape);
		}
		const int32 Count = static_cast<int32>(Shape.at.size());
		TArray<FVector> Vertices, Normals;
		TArray<FVector2D> UVs;
		TArray<FLinearColor> Colours;
		TArray<FProcMeshTangent> Tangents;
		TArray<int32> Triangles;
		Vertices.Reserve(Count);
		Normals.Reserve(Count);
		UVs.Reserve(Count);
		Colours.Reserve(Count);
		for (int32 Vertex = 0; Vertex < Count; ++Vertex)
		{
			Vertices.Add(rtr::ToUnreal(Shape.at[Vertex]));
			Normals.Add(rtr::ToUnreal(Shape.normal[Vertex]));
			UVs.Add(FVector2D(Shape.uv[Vertex].x, Shape.uv[Vertex].y));
			Colours.Add(Colour);
			if (!Shape.tangent.empty())
			{
				// None of the craft's paint is mirrored, and the picture's green goes down once the engine has it: so no tangent is flipped
				Tangents.Add(FProcMeshTangent(rtr::ToUnreal(Shape.tangent[Vertex]), false));
			}
		}
		Triangles.Reserve(static_cast<int32>(Shape.triangles.size()));
		for (const int Corner : Shape.triangles)
		{
			Triangles.Add(Corner);
		}
		const bool bCollision = false, bSRGB = false;
		Mesh->CreateMeshSection_LinearColor(Index, Vertices, Triangles, Normals, UVs, Colours, Tangents, bCollision, bSRGB);
	}
}

bool rtr::HasPaint()
{
	return Asset(TEXT("M_Spaceplane_skin")) != nullptr;
}

bool rtr::LoadCraft(const TCHAR* Name, std::vector<Shape>* Shapes)
{
	const TSharedPtr<IPlugin> Plugin = IPluginManager::Get().FindPlugin(TEXT("Spaceplane"));
	if (!Plugin.IsValid())
	{
		UE_LOG(LogSpaceplane, Error, TEXT("The plugin does not know its own folder"));
		return false;
	}
	const FString File = FPaths::Combine(Plugin->GetBaseDir(), TEXT("Shapes"), Name);
	TArray<uint8> Bytes;
	std::string Why;
	if (!FFileHelper::LoadFileToArray(Bytes, *File, FILEREAD_None))
	{
		UE_LOG(LogSpaceplane, Error, TEXT("%s is not there: the craft will be a plain one"), *File);
		return false;
	}
	if (!readGlb(Bytes.GetData(), static_cast<size_t>(Bytes.Num()), Shapes, &Why))
	{
		UE_LOG(LogSpaceplane, Error, TEXT("%s was not read: %s"), *File, *ToText(Why));
		return false;
	}
	UE_LOG(LogSpaceplane, Log, TEXT("%s: %d shapes"), *File, static_cast<int32>(Shapes->size()));
	return true;
}

void rtr::BuildPart(UProceduralMeshComponent* Mesh, const std::vector<Shape>& Shapes, TArray<FGlowing>& Glowing)
{
	Mesh->ClearAllMeshSections();
	UMaterialInterface* Plain = LoadObject<UMaterialInterface>(nullptr, PlainPath);
	int32 Index = 0;
	for (const Shape& Each : Shapes)
	{
		const FString Kind = ToText(Each.name);
		UMaterialInterface* Paint = Asset(MaterialFor(Kind));
		if (!Paint && Each.alpha < 0.99)
		{
			continue;   // the plain material cannot be seen through, and what is behind the windows is worth more
		}
		const Vec3 Colour = length(Each.glow) > length(Each.colour) ? Each.glow : Each.colour;
		Section(Mesh, Index, Each, ToColour(Colour));
		if (Paint && (Kind.StartsWith(TEXT("glow_")) || Kind == TEXT("screens")))
		{
			UMaterialInstanceDynamic* Coat = UMaterialInstanceDynamic::Create(Paint, Mesh);
			Mesh->SetMaterial(Index, Coat);
			Glowing.Add(FGlowing{Kind, Coat});
		}
		else if (Paint)
		{
			Mesh->SetMaterial(Index, Paint);
		}
		else if (Plain)
		{
			UMaterialInstanceDynamic* Coat = UMaterialInstanceDynamic::Create(Plain, Mesh);
			Coat->SetVectorParameterValue(TEXT("Color"), ToColour(Colour));
			Mesh->SetMaterial(Index, Coat);
		}
		++Index;
	}
}

void rtr::BuildPlume(UProceduralMeshComponent* Mesh)
{
	Mesh->ClearAllMeshSections();
	Section(Mesh, 0, coneShape(48), FLinearColor(0.55f, 0.75f, 1.0f, 1.0f));
	if (UMaterialInterface* Fire = Asset(TEXT("M_Spaceplane_plume")))
	{
		Mesh->SetMaterial(0, UMaterialInstanceDynamic::Create(Fire, Mesh));
	}
	else if (GEngine && GEngine->VertexColorMaterial)
	{
		Mesh->SetMaterial(0, GEngine->VertexColorMaterial);
	}
	Mesh->SetCastShadow(false);
}
