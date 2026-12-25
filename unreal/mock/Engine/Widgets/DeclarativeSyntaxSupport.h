// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

#define SLATE_BEGIN_ARGS(Widget) public: struct FArguments { FArguments()
#define SLATE_END_ARGS() };
template <class T>
TSharedRef<T> MockWidget() { TSharedRef<T> W = MakeShared<T>(); W->Construct(typename T::FArguments()); return W; }
#define SNew(Widget) MockWidget<Widget>()
#define SAssignNew(Exposed, Widget) Exposed = MockWidget<Widget>()
