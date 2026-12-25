// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Engine/EngineTypes.h"

class AActor;

struct FCollisionQueryParams
{
	void AddIgnoredActor(const AActor* InIgnoreActor) { Ignored.Add(InIgnoreActor); }
	TArray<const AActor*> Ignored;
};
struct FCollisionObjectQueryParams
{
	explicit FCollisionObjectQueryParams(ECollisionChannel QueryChannel) : Channel(QueryChannel) {}
	ECollisionChannel Channel;
};
