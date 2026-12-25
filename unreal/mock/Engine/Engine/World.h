// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Engine/EngineTypes.h"
#include "GameFramework/Actor.h"
#include "Subsystems/WorldSubsystem.h"

class APlayerController;
class AWorldSettings;
class UGameViewportClient;
struct FCollisionObjectQueryParams;
struct FCollisionQueryParams;

struct FActorSpawnParameters
{
	AActor* Owner = nullptr;
	ESpawnActorCollisionHandlingMethod SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::Undefined;
};

class UWorld : public UObject
{
	MOCK_CLASS(UWorld, UObject)
	virtual UWorld* GetWorld() const override { return const_cast<UWorld*>(this); }
	EWorldType::Type WorldType = EWorldType::None;
	AWorldSettings* GetWorldSettings(bool bCheckStreamingPersistent, bool bChecked) const { (void)bCheckStreamingPersistent; (void)bChecked; return Settings; }
	template <class T>
	T* GetSubsystem() const
	{
		for (UWorldSubsystem* Each : Subsystems) if (T* Found = Cast<T>(Each)) return Found;
		return nullptr;
	}
	template <class T>
	T* SpawnActor(UClass* Class, FTransform const& Transform, const FActorSpawnParameters& SpawnParameters)
	{
		(void)SpawnParameters;
		check(Class && Class->IsChildOf(T::StaticClass()));
		return static_cast<T*>(MockSpawn(Class, Transform));
	}
	APlayerController* GetFirstPlayerController() const { return MockPlayer; }
	UGameViewportClient* GetGameViewport() const { return MockPicture; }
	bool LineTraceSingleByObjectType(FHitResult& OutHit, const FVector& Start, const FVector& End, const FCollisionObjectQueryParams& ObjectQueryParams, const FCollisionQueryParams& Params) const;
	AActor* MockSpawn(UClass* Class, const FTransform& Transform);
	void MockBeginPlay();

	AWorldSettings* Settings = nullptr;
	std::vector<UWorldSubsystem*> Subsystems;
	std::vector<AActor*> Actors;
	bool bBegun = false;
	APlayerController* MockPlayer = nullptr;
	UGameViewportClient* MockPicture = nullptr;
	std::function<bool(const FVector&, const FVector&, FVector*)> MockGround;   // what a line meets on its way down
	mutable int MockTraces = 0;
	int DebugLines = 0;   // drawn since the count was last put to nought
	FVector DebugLow, DebugHigh;
};
