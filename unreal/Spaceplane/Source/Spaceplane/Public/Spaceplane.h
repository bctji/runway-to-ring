// Spaceplane.h - the craft: one pawn that can stand in any level, or be spawned into it, and is flown from Fly to Leave.
//
// While it flies it has the eye (a camera of its own, which the player's controller is told to look through), the keys (taken before the
// game hears them, SpaceplaneInput.h) and a display of its own over the picture. Leave gives all of it back as it was found: the thing
// that was looked at, the mouse's cursor, the keys. It possesses nothing, and changes no game mode, no level, no light, no sky, no time and
// no setting of anybody's. The flight itself is the core's (Bridge/, OrbitCore/), on a thread of its own in steps of 0.02 s; what is drawn
// is drawn between its last two steps.
//
// NOT YET COMPILED WITH UNREAL: written from Epic's 5.8 documentation and checked only against this project's own stand-ins for the engine's
// headers. MIT.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"

#include "Bridge/Desk.h"
#include "Bridge/Ground.h"
#include "Bridge/Link.h"
#include "SpaceplaneEarth.h"

#include <memory>

#include "Spaceplane.generated.h"

class APlayerController;
class FSpaceplaneInput;
class FSpaceplaneThread;
class SSpaceplaneDisplay;
class UCameraComponent;
class UMaterialInstanceDynamic;
class UProceduralMeshComponent;
class USceneComponent;

DECLARE_MULTICAST_DELEGATE(FSpaceplaneEvent);
// Every frame it flies, once it has been drawn: for a host's own sound, particles and whatever else wants its numbers (Bridge/Desk.h, Picture)
DECLARE_MULTICAST_DELEGATE_TwoParams(FSpaceplaneDrawn, const rtr::Picture&, const rtr::Snapshot&);
// It has passed the speed of sound: up through it, or down. The speed of sound there, m/s; its height over the sea, m
DECLARE_MULTICAST_DELEGATE_ThreeParams(FSpaceplaneMachOne, bool, double, double);

UCLASS()
class SPACEPLANE_API ASpaceplane : public APawn
{
	GENERATED_BODY()

public:
	ASpaceplane();

	// Begun at a latitude and a longitude and on a heading, degrees; at a height over the sea, m, and a speed through the air, m/s. With no
	// speed it stands on the host's ground there. True: it will be there in some frames, as soon as it knows the ground about it. False, and
	// GetWhyNot: it cannot.
	UFUNCTION(BlueprintCallable, Category = "Spaceplane")
	bool Fly(double Latitude, double Longitude, double Heading, double Height, double Speed);

	UFUNCTION(BlueprintCallable, Category = "Spaceplane")
	void Leave();

	// From Fly to Leave.
	UFUNCTION(BlueprintPure, Category = "Spaceplane")
	bool IsFlying() const
	{
		return State != EState::Away;
	}

	UFUNCTION(BlueprintPure, Category = "Spaceplane")
	FString GetWhyNot() const
	{
		return WhyNot;
	}

	// Latitude, longitude and height over the sea, as X, Y and Z.
	UFUNCTION(BlueprintPure, Category = "Spaceplane")
	FVector GetPlace() const;

	// Where the host has its Earth. Before Fly.
	void SetEarth(const FSpaceplaneEarth& InEarth)
	{
		Earth = InEarth;
	}

	// The host's ground at a place, m over the sea, however the host has it
	double GroundAt(double Latitude, double Longitude) const;

	virtual void Tick(float DeltaTime) override;
	virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;

	FSpaceplaneEvent OnBegun, OnLeft;
	FSpaceplaneDrawn OnDrawn;
	FSpaceplaneMachOne OnMachOne;

	// kg of propellant it begins with, of 30,000 at the most: at 15,000 it can stand on its thrust and climb
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Spaceplane")
	double Propellant = 15000.0;

	// rad the eye turns for a unit of the mouse's way
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Spaceplane")
	double MouseTurn = 0.005;

	// degrees the camera takes in from side to side
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Spaceplane")
	float Lens = 90.0f;

	// Places a frame whose ground is asked for, while it flies: a craft at Mach 1 wants some twenty
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Spaceplane")
	int32 GroundPlacesAFrame = 200;

	// 0 by day to 1 at night, for the lights it carries. The host knows; the craft does not ask.
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Spaceplane")
	float Night = 0.0f;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Spaceplane")
	TObjectPtr<USceneComponent> Body;

	// Its moving parts, each named after its bone (Bridge/Rig.h)
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Spaceplane")
	TArray<TObjectPtr<UProceduralMeshComponent>> Parts;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Spaceplane")
	TObjectPtr<UProceduralMeshComponent> LeftPlume;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Spaceplane")
	TObjectPtr<UProceduralMeshComponent> RightPlume;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Spaceplane")
	TObjectPtr<UCameraComponent> Camera;

private:
	enum class EState : uint8 { Away, Asking, Flying };   // Asking: it learns the ground it is to begin over

	struct FGlow
	{
		std::string Name;
		TWeakObjectPtr<UMaterialInstanceDynamic> Coat;
	};

	void Build();
	bool TakeOff();                      // the core is claimed, its thread begun, the desk set up
	void TakeOver();                     // the eye, the keys, the display
	void HandBack();
	void Draw(const rtr::Picture& Picture);
	void ServeGround(double Latitude, double Longitude, double Height, int32 Budget);
	void Refuse(const FString& Why);

	FSpaceplaneEarth Earth;
	EState State = EState::Away;
	FString WhyNot;
	rtr::Place Where;
	bool bBuilt = false, bTaken = false;   // bTaken: the eye and the keys are ours
	TArray<FGlow> Glows;

	std::unique_ptr<rtr::Ground> Ground;
	std::unique_ptr<rtr::Link> Link;
	std::unique_ptr<rtr::Desk> Desk;
	FSpaceplaneThread* Thread = nullptr;
	std::vector<rtr::Ground::Spot> Spots;
	std::vector<double> Heights;
	int32 Ups = 0, Downs = 0;            // through the speed of sound

	TSharedPtr<FSpaceplaneInput> Input;
	TSharedPtr<SSpaceplaneDisplay> Display;

	// as it was found
	TWeakObjectPtr<APlayerController> Player;
	TWeakObjectPtr<AActor> SeenBefore;
	bool bCursorBefore = false;
};
