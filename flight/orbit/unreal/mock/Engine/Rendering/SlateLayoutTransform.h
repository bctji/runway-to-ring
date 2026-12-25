// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

struct FSlateLayoutTransform
{
	FSlateLayoutTransform() = default;
	explicit FSlateLayoutTransform(const UE::Slate::FDeprecateVector2DParameter& InTranslation) : Translation(InTranslation) {}
	FVector2f Translation;
};
