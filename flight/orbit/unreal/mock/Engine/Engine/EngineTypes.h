// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

namespace EWorldType { enum Type : int { None, Game, Editor, PIE, EditorPreview, GamePreview, GameRPC, Inactive }; }
namespace EComponentMobility { enum Type { Static, Stationary, Movable }; }
namespace EEndPlayReason { enum Type { Destroyed, LevelTransition, EndPlayInEditor, RemovedFromWorld, Quit }; }
enum class ETeleportType : uint8 { None, TeleportPhysics, ResetPhysics };
enum class ESpawnActorCollisionHandlingMethod : uint8 { Undefined, AlwaysSpawn, AdjustIfPossibleButAlwaysSpawn, AdjustIfPossibleButDontSpawnIfColliding, DontSpawnIfColliding };
namespace ECollisionEnabled { enum Type : int { NoCollision, QueryOnly, PhysicsOnly, QueryAndPhysics }; }
enum ECollisionChannel : int { ECC_WorldStatic, ECC_WorldDynamic, ECC_Pawn, ECC_Visibility };
enum EAspectRatioAxisConstraint : int { AspectRatio_MaintainYFOV, AspectRatio_MaintainXFOV, AspectRatio_MajorAxisFOV };
struct FHitResult
{
	FVector ImpactPoint;
};
