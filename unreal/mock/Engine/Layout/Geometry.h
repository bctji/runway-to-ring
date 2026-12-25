// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Rendering/SlateLayoutTransform.h"

struct FPaintGeometry
{
	FVector2f At, Size;
};
struct FGeometry
{
	FVector2f Size;
	UE::Slate::FDeprecateVector2DResult GetLocalSize() const { return UE::Slate::FDeprecateVector2DResult(Size.X, Size.Y); }
	FPaintGeometry ToPaintGeometry() const { return {FVector2f(), Size}; }
	FPaintGeometry ToPaintGeometry(const UE::Slate::FDeprecateVector2DParameter& InLocalSize, const FSlateLayoutTransform& InLayoutTransform) const { return {InLayoutTransform.Translation, InLocalSize}; }
};
