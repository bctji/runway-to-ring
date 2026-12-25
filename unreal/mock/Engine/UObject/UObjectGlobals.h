// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

enum ELoadFlags : uint32 { LOAD_None = 0, LOAD_Quiet = 1, LOAD_NoWarn = 2 };
class UPackageMap;
UObject* MockLoad(const TCHAR* Path);

template <class T>
T* LoadObject(UObject* Outer, FStringView Name, FStringView Filename = FStringView(), uint32 LoadFlags = LOAD_None, UPackageMap* Sandbox = nullptr) { (void)Outer; (void)Filename; (void)LoadFlags; (void)Sandbox; return Cast<T>(MockLoad(std::wstring(Name.S).c_str())); }
