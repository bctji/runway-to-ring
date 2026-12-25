// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

enum ELoadFlags : uint32 { LOAD_None = 0, LOAD_Quiet = 1, LOAD_NoWarn = 2 };
class UPackageMap;
UObject* MockLoad(const TCHAR* Path);

template <class T>
T* LoadObject(UObject* Outer, const TCHAR* Name, const TCHAR* Filename, uint32 LoadFlags, UPackageMap* Sandbox) { (void)Outer; (void)Filename; (void)LoadFlags; (void)Sandbox; return Cast<T>(MockLoad(Name)); }
