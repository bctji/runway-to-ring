// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Widgets/SWidget.h"

class SViewport : public SWidget
{
	virtual int32 OnPaint(const FPaintArgs&, const FGeometry&, const FSlateRect&, FSlateWindowElementList&, int32 LayerId, const FWidgetStyle&, bool) const override { return LayerId; }
	virtual FVector2D ComputeDesiredSize(float) const override { return FVector2D(); }
};
