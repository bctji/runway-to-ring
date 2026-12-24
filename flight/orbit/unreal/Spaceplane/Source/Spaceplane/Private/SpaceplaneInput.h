// SpaceplaneInput.h - the keys, the mouse and the pad, taken while the craft is flown before the game they belong to hears of them, and
// given back untouched when it is not: nothing of the host's bindings, contexts or input modes is changed. What is held with Alt or
// Ctrl goes by, for that is how somebody leaves a game; so does the console's key, and all of it while the console is open.
// https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Slate/IInputProcessor?application_version=5.8
//
// A host that asks the machine itself for its keys, past the engine, still sees them: it has to ask USpaceplaneSubsystem::IsFlying first.
// NOT YET COMPILED WITH UNREAL. MIT.
#pragma once

#include "CoreMinimal.h"
#include "Framework/Application/IInputProcessor.h"

#include "Bridge/Fingers.h"

class FSpaceplaneInput : public IInputProcessor
{
public:
	virtual ~FSpaceplaneInput();

	virtual void Tick(const float DeltaTime, FSlateApplication& SlateApp, TSharedRef<ICursor> Cursor) override;
	virtual bool HandleKeyDownEvent(FSlateApplication& SlateApp, const FKeyEvent& InKeyEvent) override;
	virtual bool HandleKeyUpEvent(FSlateApplication& SlateApp, const FKeyEvent& InKeyEvent) override;
	virtual bool HandleAnalogInputEvent(FSlateApplication& SlateApp, const FAnalogInputEvent& InAnalogInputEvent) override;
	virtual bool HandleMouseMoveEvent(FSlateApplication& SlateApp, const FPointerEvent& MouseEvent) override;
	virtual bool HandleMouseButtonDownEvent(FSlateApplication& SlateApp, const FPointerEvent& MouseEvent) override;
	virtual bool HandleMouseButtonUpEvent(FSlateApplication& SlateApp, const FPointerEvent& MouseEvent) override;
	virtual bool HandleMouseWheelOrGestureEvent(FSlateApplication& SlateApp, const FPointerEvent& InWheelEvent, const FPointerEvent* InGestureEvent) override;

	rtr::Fingers Fingers;
	TArray<rtr::Press> Pressed;      // since the last frame, in their order
	bool bWantsOut = false;          // Escape

private:
	bool Ours(FSlateApplication& SlateApp);
};
