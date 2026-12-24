// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

class UConsole : public UObject
{
	MOCK_CLASS(UConsole, UObject)
	virtual bool ConsoleActive() { return bMockOpen; }
	bool bMockOpen = false;
};
