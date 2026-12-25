// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "InputCoreTypes.h"

class FInputEvent
{
public:
	bool IsRepeat() const { return bRepeat; }
	bool IsShiftDown() const { return bShift; }
	bool IsControlDown() const { return bControl; }
	bool IsAltDown() const { return bAlt; }
	uint32 GetUserIndex() const { return 0; }
	bool bRepeat = false, bShift = false, bControl = false, bAlt = false;
};
class FKeyEvent : public FInputEvent
{
public:
	FKey GetKey() const { return Key; }
	FKey Key;
};
class FAnalogInputEvent : public FKeyEvent
{
public:
	float GetAnalogValue() const { return Value; }
	float Value = 0;
};
class FPointerEvent : public FInputEvent
{
public:
	const UE::Slate::FDeprecateVector2DResult& GetCursorDelta() const { return Delta; }
	float GetWheelDelta() const { return Wheel; }
	UE::Slate::FDeprecateVector2DResult Delta;
	float Wheel = 0;
};
