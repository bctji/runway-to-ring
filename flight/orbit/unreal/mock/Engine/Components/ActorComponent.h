// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Engine/EngineTypes.h"
#include "UObject/Object.h"

class AActor;

class UActorComponent : public UObject
{
	MOCK_CLASS(UActorComponent, UObject)
	AActor* GetOwner() const;
	void RegisterComponent();   // and its actor knows of it
	virtual void Activate(bool bReset) { (void)bReset; bActive = true; }
	virtual void Deactivate() { bActive = false; }
	virtual void BeginPlay() {}

	bool bRegistered = false, bActive = false;
};
