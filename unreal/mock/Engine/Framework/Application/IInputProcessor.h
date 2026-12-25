// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

class FSlateApplication;
class FKeyEvent;
class FAnalogInputEvent;
class FPointerEvent;
class ICursor;

class IInputProcessor
{
public:
	IInputProcessor() = default;
	virtual ~IInputProcessor() = default;
	virtual void Tick(const float DeltaTime, FSlateApplication& SlateApp, TSharedRef<ICursor> Cursor) = 0;
	virtual bool HandleKeyDownEvent(FSlateApplication&, const FKeyEvent&) { return false; }
	virtual bool HandleKeyUpEvent(FSlateApplication&, const FKeyEvent&) { return false; }
	virtual bool HandleAnalogInputEvent(FSlateApplication&, const FAnalogInputEvent&) { return false; }
	virtual bool HandleMouseMoveEvent(FSlateApplication&, const FPointerEvent&) { return false; }
	virtual bool HandleMouseButtonDownEvent(FSlateApplication&, const FPointerEvent&) { return false; }
	virtual bool HandleMouseButtonUpEvent(FSlateApplication&, const FPointerEvent&) { return false; }
	virtual bool HandleMouseWheelOrGestureEvent(FSlateApplication&, const FPointerEvent&, const FPointerEvent*) { return false; }
};
