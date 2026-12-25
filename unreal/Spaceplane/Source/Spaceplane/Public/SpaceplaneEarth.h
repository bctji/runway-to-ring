// SpaceplaneEarth.h - a host's Earth, as the guest wants to know it: three functions. All latitudes and longitudes are degrees, all
// heights metres over the sea.
//
// NOT YET COMPILED WITH UNREAL: written from Epic's 5.8 documentation and checked only against this project's own stand-ins for the
// engine's headers. MIT.
#pragma once

#include "CoreMinimal.h"
#include "Templates/Function.h"

struct SPACEPLANE_API FSpaceplaneEarth
{
	// Where in the world a place is: a transform with no scale whose X points east there, its Y south and its Z up. The craft, the eye
	// and all else are laid on this, wherever and whichever way up the host has its Earth. An ellipsoid is as good as a ball: near the
	// craft they are the same to a hair, and the core never hears of the difference.
	TFunction<FTransform(double Latitude, double Longitude, double Height)> Place;

	// The other way about: latitude, longitude and height, as X, Y and Z, of a point of the world.
	TFunction<FVector(const FVector& Point)> Where;

	// The ground's height at a place. It is asked for a few dozen places a frame, on the game's thread, some of them 14 km off. A host that
	// has heights in memory gives them here. Left empty, a line is traced down along Place's Z against what is WorldStatic, which only
	// finds ground that has been loaded with its collision: where it finds none, the sea is taken to be there.
	TFunction<double(double Latitude, double Longitude)> Ground;

	bool IsWhole() const
	{
		return static_cast<bool>(Place) && static_cast<bool>(Where);
	}

	// A level that is a plane, Z up, X east, Y south, its origin at this place: what the guest takes a world for that says nothing.
	static FSpaceplaneEarth Map(double Latitude, double Longitude);

	// A whole Earth about `Centre`, of a radius in metres. `Turn`: how it is turned from having latitude 0, longitude 0 on X, 90 degrees
	// east on -Y, and the north pole on Z.
	static FSpaceplaneEarth Ball(const FVector& Centre, const FQuat& Turn, double Radius);
};
