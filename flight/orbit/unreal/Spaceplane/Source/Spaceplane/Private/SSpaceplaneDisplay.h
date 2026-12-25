// SSpaceplaneDisplay.h - the pilot's display over the host's picture: a widget of its own on the viewport, so that the host's head-up
// display, whatever it is, is neither replaced nor asked. What is on it is worked out in Bridge/Display.h; here it is drawn.
//
// OnPaint and ComputeDesiredSize are what a leaf widget has to have; no page of the 5.8 reference prints their signatures. They are
// written from memory, with the arguments the page gives for SWidget::Paint:
// https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/SlateCore/SWidget?application_version=5.8
// If the compiler objects to one of them, SWidget.h in the engine's own folder has the right one. NOT YET COMPILED WITH UNREAL. MIT.
#pragma once

#include "CoreMinimal.h"
#include "Widgets/DeclarativeSyntaxSupport.h"
#include "Widgets/SLeafWidget.h"

#include "Bridge/Display.h"

class SSpaceplaneDisplay : public SLeafWidget
{
public:
	SLATE_BEGIN_ARGS(SSpaceplaneDisplay) {}
	SLATE_END_ARGS()

	void Construct(const FArguments& InArgs);

	rtr::Display Drawn;

	// How large the picture was when it was last painted, in the widget's units.
	FVector2D Size() const
	{
		return Painted;
	}

	virtual int32 OnPaint(const FPaintArgs& Args, const FGeometry& AllottedGeometry, const FSlateRect& MyCullingRect, FSlateWindowElementList& OutDrawElements, int32 LayerId, const FWidgetStyle& InWidgetStyle, bool bParentEnabled) const override;
	virtual FVector2D ComputeDesiredSize(float LayoutScaleMultiplier) const override;

private:
	mutable FVector2D Painted = FVector2D(1920.0, 1080.0);
};
