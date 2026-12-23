// RtrHud.cpp - see RtrHud.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrHud.h"

#include "CanvasItem.h"
#include "Engine/Canvas.h"
#include "Fonts/SlateFontInfo.h"
#include "Styling/CoreStyle.h"

#include "RtrConvert.h"
#include "RtrSim.h"

#include "Quiet.h"

namespace
{
	const FLinearColor Ink(0.85f, 0.92f, 1.0f, 1.0f), Dim(0.55f, 0.65f, 0.75f, 1.0f), Amber(1.0f, 0.72f, 0.25f, 1.0f), Green(0.3f, 1.0f, 0.5f, 1.0f), Magenta(1.0f, 0.3f, 0.9f, 1.0f);

	// The engine's own fixed-width face. No page names the typefaces; one that is not there gives the first there is.
	FSlateFontInfo Face(int32 Points)
	{
		return FCoreStyle::GetDefaultFontStyle(TEXT("Mono"), static_cast<float>(Points), FFontOutlineSettings());
	}

	// A letter of it is about six tenths as wide as it is high, and a point is 96/72 of a pixel: near enough to put a line
	// in the middle.
	float WidthOf(const FString& Text, int32 Points)
	{
		return static_cast<float>(Text.Len()) * static_cast<float>(Points) * (96.0f / 72.0f) * 0.6f;
	}
}

void ARtrHud::Say(const FString& Text, float X, float Y, int32 Points, const FLinearColor& Colour)
{
	FCanvasTextItem Item(FVector2D(X, Y), FText::FromString(Text), Face(Points), Colour);
	Item.EnableShadow(FLinearColor(0.0f, 0.0f, 0.0f, 0.8f), FVector2D(1.0, 1.0));
	Canvas->DrawItem(Item);
}

void ARtrHud::SayInTheMiddle(const FString& Text, float Y, int32 Points, const FLinearColor& Colour)
{
	Say(Text, FMath::Max(8.0f, (Canvas->ClipX - WidthOf(Text, Points)) * 0.5f), Y, Points, Colour);
}

void ARtrHud::MarkAt(const rtr::Mark& Mark, const TCHAR* Name, const FLinearColor& Colour, float Size, bool bCross)
{
	if (!Mark.shown)
	{
		return;
	}
	// Z is over 0 for what is in front of the eye; behind it X and Y mean nothing
	const FVector At = Project(rtr::ToUnreal(Mark.at), true);
	if (At.Z <= 0.0 || At.X < 0.0 || At.Y < 0.0 || At.X > Canvas->ClipX || At.Y > Canvas->ClipY)
	{
		return;
	}
	const float X = static_cast<float>(At.X), Y = static_cast<float>(At.Y);
	if (bCross)
	{
		DrawLine(X - Size, Y, X - Size * 0.35f, Y, Colour, 1.5f);
		DrawLine(X + Size * 0.35f, Y, X + Size, Y, Colour, 1.5f);
		DrawLine(X, Y - Size, X, Y - Size * 0.35f, Colour, 1.5f);
		DrawLine(X, Y + Size * 0.35f, X, Y + Size, Colour, 1.5f);
	}
	else
	{
		DrawLine(X, Y - Size, X + Size, Y, Colour, 1.5f);
		DrawLine(X + Size, Y, X, Y + Size, Colour, 1.5f);
		DrawLine(X, Y + Size, X - Size, Y, Colour, 1.5f);
		DrawLine(X - Size, Y, X, Y - Size, Colour, 1.5f);
	}
	if (Name[0] != 0)
	{
		Say(Name, X + Size + 4.0f, Y - 7.0f, 9, Colour);
	}
}

void ARtrHud::DrawHUD()
{
	Super::DrawHUD();
	if (!Canvas)
	{
		return;
	}
	const URtrSim* Sim = URtrSim::Of(this);
	const rtr::Picture* Picture = Sim ? Sim->GetPicture() : nullptr;
	if (!Picture)
	{
		// nothing to fly is said in the middle of the screen, not left as a black one
		const FString Why = !Sim ? FString(TEXT("There is no RtrSim in this world: is it a game's?")) : !Sim->Trouble().IsEmpty() ? Sim->Trouble() : FString(TEXT("The core is making ready"));
		SayInTheMiddle(Why, Canvas->ClipY * 0.5f, 14, Amber);
		return;
	}

	MarkAt(Picture->way, TEXT(""), Green, 12.0f, false);
	MarkAt(Picture->nose, TEXT(""), Ink, 14.0f, true);
	MarkAt(Picture->director, TEXT(""), Magenta, 18.0f, false);
	MarkAt(Picture->station, TEXT("RING"), Dim, 10.0f, false);
	MarkAt(Picture->port, TEXT("PORT"), Amber, 8.0f, false);
	MarkAt(Picture->pad, TEXT("PAD"), Amber, 8.0f, false);

	float Y = 24.0f;
	for (const std::string& Line : Picture->help.empty() ? Picture->lines : Picture->help)
	{
		Say(rtr::ToText(Line), 24.0f, Y, 11, Ink);
		Y += 19.0f;
	}
	if (!Picture->say.empty())
	{
		SayInTheMiddle(rtr::ToText(Picture->say), Canvas->ClipY * 0.2f, 14, Amber);
	}
	if (!Picture->caption.title.empty())
	{
		float Down = Canvas->ClipY - 176.0f;
		SayInTheMiddle(rtr::ToText(Picture->caption.title), Down, 16, Green);
		for (const std::string& Line : rtr::inLines(Picture->caption.text, 96))
		{
			Down += 26.0f;
			SayInTheMiddle(rtr::ToText(Line), Down, 12, Ink);
		}
	}
	SayInTheMiddle(rtr::ToText(Picture->status.line), Canvas->ClipY - 74.0f, 14, Ink);
	SayInTheMiddle(rtr::ToText(Picture->status.hint), Canvas->ClipY - 44.0f, 10, Dim);
	// The picture is carried on over a step that is late, for a tenth of a second (Bridge/Moment.h): past that it stands,
	// and whoever wonders why is told.
	if (Picture->late > rtr::AHEAD_STEPS * FMath::Max(1.0, Picture->warp))
	{
		SayInTheMiddle(FString::Printf(TEXT("the core is %d steps behind; its slowest in this minute took %.0f ms"), static_cast<int32>(Picture->late), Picture->slowest * 1000.0), Canvas->ClipY - 22.0f, 9, Amber);
	}
}
