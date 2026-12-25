// SSpaceplaneDisplay.cpp - see SSpaceplaneDisplay.h. NOT YET COMPILED WITH UNREAL. MIT.

#include "SSpaceplaneDisplay.h"

#include "Fonts/SlateFontInfo.h"
#include "Layout/Geometry.h"
#include "Rendering/DrawElements.h"
#include "Rendering/SlateLayoutTransform.h"
#include "Styling/CoreStyle.h"

#include "RtrConvert.h"

#include "Quiet.h"

namespace
{
	FLinearColor ToInk(unsigned Rgba)
	{
		const FColor Colour(static_cast<uint8>(Rgba >> 24), static_cast<uint8>(Rgba >> 16), static_cast<uint8>(Rgba >> 8), static_cast<uint8>(Rgba));
		return FLinearColor(Colour);
	}

	// The engine's own fixed-width face. No page names the typefaces; one that is not there gives the first there is.
	FSlateFontInfo Face(int32 Points)
	{
		return FCoreStyle::GetDefaultFontStyle(TEXT("Mono"), static_cast<float>(Points), FFontOutlineSettings());
	}

	// A letter of it is about six tenths as wide as it is high, and a point is 96/72 of a unit: near enough to put a line in the middle.
	double WidthOf(const FString& Text, int32 Points)
	{
		return Text.Len() * Points * (96.0 / 72.0) * 0.6;
	}
}

void SSpaceplaneDisplay::Construct(const FArguments& InArgs)
{
	SetVisibility(EVisibility::HitTestInvisible);   // seen, and never in the way of a click
	ForceVolatile(true);                            // it is another picture every frame
}

FVector2D SSpaceplaneDisplay::ComputeDesiredSize(float LayoutScaleMultiplier) const
{
	return FVector2D(0.0, 0.0);
}

int32 SSpaceplaneDisplay::OnPaint(const FPaintArgs& Args, const FGeometry& AllottedGeometry, const FSlateRect& MyCullingRect, FSlateWindowElementList& OutDrawElements, int32 LayerId, const FWidgetStyle& InWidgetStyle, bool bParentEnabled) const
{
	Painted = FVector2D(AllottedGeometry.GetLocalSize());
	for (const rtr::Stroke& Stroke : Drawn.strokes)
	{
		TArray<FVector2f> Points;
		Points.Add(FVector2f(static_cast<float>(Stroke.x0), static_cast<float>(Stroke.y0)));
		Points.Add(FVector2f(static_cast<float>(Stroke.x1), static_cast<float>(Stroke.y1)));
		FSlateDrawElement::MakeLines(OutDrawElements, static_cast<uint32>(LayerId), AllottedGeometry.ToPaintGeometry(), MoveTemp(Points), ESlateDrawEffect::None, ToInk(Stroke.rgba), true, static_cast<float>(Stroke.thick));
	}
	for (const rtr::Letters& Letters : Drawn.letters)
	{
		const FString Text = rtr::ToText(Letters.text);
		const double Wide = WidthOf(Text, Letters.size), X = Letters.lean < 0 ? Letters.x : Letters.lean == 0 ? Letters.x - Wide / 2.0 : Letters.x - Wide;
		const FVector2f At(static_cast<float>(X), static_cast<float>(Letters.y)), Room(static_cast<float>(Wide * 1.2 + 20.0), static_cast<float>(Letters.size) * 2.0f);
		FSlateDrawElement::MakeText(OutDrawElements, static_cast<uint32>(LayerId + 1), AllottedGeometry.ToPaintGeometry(Room, FSlateLayoutTransform(At)), Text, Face(Letters.size), ESlateDrawEffect::None, ToInk(Letters.rgba));
	}
	return LayerId + 1;
}
