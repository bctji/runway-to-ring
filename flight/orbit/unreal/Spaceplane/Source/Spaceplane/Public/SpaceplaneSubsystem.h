// SpaceplaneSubsystem.h - the one door for a host: Begin, End, IsFlying. It spawns the craft where there is none and keeps it for the next
// time. In the console: Spaceplane.Fly, with nothing after it to begin where the player looks from, or with a latitude, a longitude, a
// heading, a height over the sea in metres and a speed in metres a second; Spaceplane.Leave.
//
// https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UWorldSubsystem?application_version=5.8
// NOT YET COMPILED WITH UNREAL. MIT.
#pragma once

#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"

#include "Spaceplane.h"
#include "SpaceplaneEarth.h"

#include "SpaceplaneSubsystem.generated.h"

UCLASS()
class SPACEPLANE_API USpaceplaneSubsystem : public UWorldSubsystem
{
	GENERATED_BODY()

public:
	static USpaceplaneSubsystem* Of(const UObject* Someone);

	// The host's Earth (SpaceplaneEarth.h). Said once, before the first Begin; a world that says nothing is taken for a flat map whose origin is
	// where the flight begins.
	void SetEarth(const FSpaceplaneEarth& InEarth);

	UFUNCTION(BlueprintCallable, Category = "Spaceplane")
	bool Begin(double Latitude, double Longitude, double Heading, double Height, double Speed);

	// Where the player looks from, the way they look, at 220 m/s and at least 300 m over the ground.
	UFUNCTION(BlueprintCallable, Category = "Spaceplane")
	bool BeginHere();

	UFUNCTION(BlueprintCallable, Category = "Spaceplane")
	void End();

	// For whoever must do nothing while it is so: a game that ends at the first touch of a key, a camera of the host's, a timer
	UFUNCTION(BlueprintPure, Category = "Spaceplane")
	bool IsFlying() const;

	// The craft, once there is one: its events, its numbers.
	UFUNCTION(BlueprintPure, Category = "Spaceplane")
	ASpaceplane* GetCraft() const
	{
		return Craft;
	}

	virtual void Deinitialize() override;

protected:
	virtual bool DoesSupportWorldType(const EWorldType::Type WorldType) const override;

private:
	ASpaceplane* Ready();

	UPROPERTY(Transient)
	TObjectPtr<ASpaceplane> Craft;

	FSpaceplaneEarth Earth;
};
