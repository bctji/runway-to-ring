// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Fonts/SlateFontInfo.h"
#include "Layout/Geometry.h"

enum class ESlateDrawEffect : uint8 { None };

class FSlateWindowElementList
{
public:
	struct FSaid { std::wstring Text; float X, Y; };
	std::vector<FSaid> Said;
	int Lines = 0;
};

class FSlateDrawElement
{
public:
	static void MakeLines(FSlateWindowElementList& ElementList, uint32 InLayer, const FPaintGeometry& PaintGeometry, TArray<FVector2f> Points, ESlateDrawEffect InDrawEffects, const FLinearColor& InTint, bool bAntialias, float Thickness)
	{
		(void)InLayer; (void)PaintGeometry; (void)InDrawEffects; (void)InTint; (void)bAntialias;
		check(Points.Num() >= 2 && Thickness > 0);
		for (const FVector2f& P : Points) check(std::isfinite(P.X + P.Y));
		++ElementList.Lines;
	}
	static void MakeText(FSlateWindowElementList& ElementList, uint32 InLayer, const FPaintGeometry& PaintGeometry, const FString& InText, const FSlateFontInfo& InFontInfo, ESlateDrawEffect InDrawEffects, const FLinearColor& InTint)
	{
		(void)InLayer; (void)InDrawEffects; (void)InTint;
		check(InFontInfo.Size > 0);
		ElementList.Said.push_back({*InText, PaintGeometry.At.X, PaintGeometry.At.Y});
	}
};
