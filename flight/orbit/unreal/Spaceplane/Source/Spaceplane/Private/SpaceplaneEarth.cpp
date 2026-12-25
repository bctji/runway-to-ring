// SpaceplaneEarth.cpp - see SpaceplaneEarth.h. NOT YET COMPILED WITH UNREAL. MIT.

#include "SpaceplaneEarth.h"

#include "Bridge/Earth.h"
#include "RtrConvert.h"

#include "Quiet.h"

namespace
{
	FTransform ToTransform(const rtr::Pose& Pose)
	{
		return FTransform(rtr::ToUnreal(Pose.turn), rtr::ToUnreal(Pose.at), FVector(1.0, 1.0, 1.0));
	}

	FVector ToPlace(const rtr::Where& Where)
	{
		return FVector(Where.lat, Where.lon, Where.height);
	}
}

FSpaceplaneEarth FSpaceplaneEarth::Map(double Latitude, double Longitude)
{
	FSpaceplaneEarth Earth;
	Earth.Place = [Latitude, Longitude](double At, double Along, double Height)
	{
		return ToTransform(rtr::onMap(At, Along, Height, Latitude, Longitude));
	};
	Earth.Where = [Latitude, Longitude](const FVector& Point)
	{
		return ToPlace(rtr::mapPlace(rtr::Vec3{Point.X, Point.Y, Point.Z}, Latitude, Longitude));
	};
	return Earth;
}

FSpaceplaneEarth FSpaceplaneEarth::Ball(const FVector& Centre, const FQuat& Turn, double Radius)
{
	FSpaceplaneEarth Earth;
	Earth.Place = [Centre, Turn, Radius](double At, double Along, double Height)
	{
		const rtr::Pose Pose = rtr::onBall(At, Along, Height, Radius);
		return FTransform(Turn * rtr::ToUnreal(Pose.turn), Centre + Turn.RotateVector(rtr::ToUnreal(Pose.at)), FVector(1.0, 1.0, 1.0));
	};
	Earth.Where = [Centre, Turn, Radius](const FVector& Point)
	{
		const FVector At = Turn.UnrotateVector(Point - Centre);
		return ToPlace(rtr::ballPlace(rtr::Vec3{At.X, At.Y, At.Z}, Radius));
	};
	return Earth;
}
