// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

class FPaintArgs {};
class FSlateRect {};
class FWidgetStyle {};
class FSlateWindowElementList;
struct FGeometry;

enum class EFocusCause : uint8 { Mouse, SetDirectly };
struct EVisibility
{
	int V = 0;
	static const EVisibility Visible, HitTestInvisible;
};
template <class T>
struct TOptional
{
	bool bSet = false;
	T Value{};
	bool IsSet() const { return bSet; }
};

class SWidget
{
public:
	virtual ~SWidget() = default;
	virtual void SetVisibility(EVisibility InVisibility) { MockSeen = InVisibility; }
	void ForceVolatile(bool bForce) { bMockVolatile = bForce; }
	TOptional<EFocusCause> HasAnyUserFocus() const { return {bMockFocus, EFocusCause::SetDirectly}; }
	bool HasUserFocusedDescendants(int32 UserIndex) const { (void)UserIndex; return false; }
	int32 Paint(const FPaintArgs& Args, const FGeometry& AllottedGeometry, const FSlateRect& MyCullingRect, FSlateWindowElementList& OutDrawElements, int32 LayerId, const FWidgetStyle& InWidgetStyle, bool bParentEnabled) const { return OnPaint(Args, AllottedGeometry, MyCullingRect, OutDrawElements, LayerId, InWidgetStyle, bParentEnabled); }
	bool bMockFocus = false, bMockVolatile = false;
	EVisibility MockSeen;

private:
	virtual int32 OnPaint(const FPaintArgs& Args, const FGeometry& AllottedGeometry, const FSlateRect& MyCullingRect, FSlateWindowElementList& OutDrawElements, int32 LayerId, const FWidgetStyle& InWidgetStyle, bool bParentEnabled) const = 0;
	virtual FVector2D ComputeDesiredSize(float LayoutScaleMultiplier) const = 0;
};
