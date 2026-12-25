// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

#include <functional>

template <class Signature>
using TFunction = std::function<Signature>;
