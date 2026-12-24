// SpaceplaneInput.cpp - see SpaceplaneInput.h. NOT YET COMPILED WITH UNREAL. MIT.

#include "SpaceplaneInput.h"

#include "Engine/Console.h"
#include "CoreGlobals.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Framework/Application/SlateApplication.h"
#include "Input/Events.h"
#include "InputCoreTypes.h"
#include "Widgets/SViewport.h"

#include <string>

#include "Quiet.h"

namespace
{
	std::string NameOf(const FKey& Key)
	{
		return std::string(TCHAR_TO_UTF8(*Key.GetFName().ToString()));
	}
}

FSpaceplaneInput::~FSpaceplaneInput()
{
}

void FSpaceplaneInput::Tick(const float DeltaTime, FSlateApplication& SlateApp, TSharedRef<ICursor> Cursor)
{
}

// Whether what comes is for the craft: not while the console is open; and in the editor, only while the game's picture has the keys.
bool FSpaceplaneInput::Ours(FSlateApplication& SlateApp)
{
	const UGameViewportClient* Game = GEngine ? GEngine->GameViewport : nullptr;
	bool bOurs = !(Game && Game->ViewportConsole && Game->ViewportConsole->ConsoleActive());
	if (bOurs && GIsEditor)
	{
		const TSharedPtr<SViewport> Picture = SlateApp.GetGameViewport();
		bOurs = Picture.IsValid() && (Picture->HasAnyUserFocus().IsSet() || Picture->HasUserFocusedDescendants(0));
	}
	if (!bOurs)
	{
		Fingers.letGo();   // nobody will say when they go up
	}
	return bOurs;
}

bool FSpaceplaneInput::HandleKeyDownEvent(FSlateApplication& SlateApp, const FKeyEvent& InKeyEvent)
{
	const FKey Key = InKeyEvent.GetKey();
	if (InKeyEvent.IsAltDown() || InKeyEvent.IsControlDown() || Key == EKeys::Tilde || !Ours(SlateApp))
	{
		return false;
	}
	if (Key == EKeys::Escape)
	{
		bWantsOut = true;
		return true;
	}
	const rtr::Press What = Fingers.key(NameOf(Key), true);
	if (What != rtr::Press::Count && !InKeyEvent.IsRepeat())
	{
		Pressed.Add(What);
	}
	return true;   // ours or no use to us, the host does not hear of it
}

bool FSpaceplaneInput::HandleKeyUpEvent(FSlateApplication& SlateApp, const FKeyEvent& InKeyEvent)
{
	Fingers.key(NameOf(InKeyEvent.GetKey()), false);
	return false;   // a key let go may have been pressed before the craft came, and whoever heard it go down should hear it go up
}

bool FSpaceplaneInput::HandleAnalogInputEvent(FSlateApplication& SlateApp, const FAnalogInputEvent& InAnalogInputEvent)
{
	if (!Ours(SlateApp))
	{
		return false;
	}
	Fingers.stick(NameOf(InAnalogInputEvent.GetKey()), InAnalogInputEvent.GetAnalogValue());
	return true;
}

bool FSpaceplaneInput::HandleMouseMoveEvent(FSlateApplication& SlateApp, const FPointerEvent& MouseEvent)
{
	if (!Ours(SlateApp))
	{
		return false;
	}
	const FVector2D Moved(MouseEvent.GetCursorDelta());
	Fingers.mouse(Moved.X, Moved.Y);
	return true;
}

bool FSpaceplaneInput::HandleMouseButtonDownEvent(FSlateApplication& SlateApp, const FPointerEvent& MouseEvent)
{
	return Ours(SlateApp) && !GIsEditor;   // in the editor a click is how its picture gets the keys at all
}

bool FSpaceplaneInput::HandleMouseButtonUpEvent(FSlateApplication& SlateApp, const FPointerEvent& MouseEvent)
{
	return false;
}

bool FSpaceplaneInput::HandleMouseWheelOrGestureEvent(FSlateApplication& SlateApp, const FPointerEvent& InWheelEvent, const FPointerEvent* InGestureEvent)
{
	if (!Ours(SlateApp))
	{
		return false;
	}
	Fingers.wheel(InWheelEvent.GetWheelDelta());
	return true;
}
