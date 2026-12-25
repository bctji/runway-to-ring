// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Framework/Application/IInputProcessor.h"

class SViewport;

class FSlateApplication
{
public:
	static bool IsInitialized() { return true; }
	static FSlateApplication& Get() { static FSlateApplication A; return A; }
	bool RegisterInputPreProcessor(TSharedPtr<class IInputProcessor> InputProcessor) { check(InputProcessor.IsValid()); MockFirst.Add(InputProcessor); return true; }
	void UnregisterInputPreProcessor(TSharedPtr<class IInputProcessor> InputProcessor)
	{
		TArray<TSharedPtr<IInputProcessor>> Left;
		for (const TSharedPtr<IInputProcessor>& Each : MockFirst) if (!(Each == InputProcessor)) Left.Add(Each);
		check(Left.Num() == MockFirst.Num() - 1);
		MockFirst = Left;
	}
	TSharedPtr<SViewport> GetGameViewport() const { return MockViewport; }

	TArray<TSharedPtr<IInputProcessor>> MockFirst;   // who hears of a key before the game does
	TSharedPtr<SViewport> MockViewport;
};
