// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "GameFramework/Controller.h"
#include "InputCoreTypes.h"

class APlayerCameraManager;
class AHUD;
class ULocalPlayer;
class UPlayerInput;

struct FViewTargetTransitionParams {};
struct FInputModeDataBase {};
struct FInputModeGameOnly : FInputModeDataBase {};

class APlayerController : public AController
{
	MOCK_CLASS(APlayerController, AController)
	virtual void PlayerTick(float DeltaTime);
	virtual void SetInputMode(const FInputModeDataBase& InData) { (void)InData; bInputModeSet = true; }
	bool IsInputKeyDown(FKey Key) const;
	virtual void SetViewTarget(AActor* NewViewTarget, FViewTargetTransitionParams TransitionParams) { (void)TransitionParams; check(NewViewTarget); MockSeen = NewViewTarget; }
	virtual AActor* GetViewTarget() const { return MockSeen; }
	virtual void SetShowMouseCursor(bool bShow) { bShowMouseCursor = bShow; }
	virtual void GetPlayerViewPoint(FVector& Location, FRotator& Rotation) const { Location = MockEye; Rotation = MockLook; }
	uint32 bShowMouseCursor : 1;
	APlayerController() : bShowMouseCursor(0) {}
	AActor* MockSeen = nullptr;
	FVector MockEye;
	FRotator MockLook;
	ULocalPlayer* GetLocalPlayer() const { return Player; }
	void MockSetup() { SetupInputComponent(); check(bSetUpBase); }

	TObjectPtr<UPlayerInput> PlayerInput;
	TObjectPtr<APlayerCameraManager> PlayerCameraManager;
	ULocalPlayer* Player = nullptr;
	AHUD* Hud = nullptr;
	bool bInputModeSet = false, bSetUpBase = false;

protected:
	virtual void SetupInputComponent() { bSetUpBase = true; }
};
