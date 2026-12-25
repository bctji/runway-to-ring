// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

class UMaterial;
class UGameViewportClient;

class UEngine : public UObject
{
	MOCK_CLASS(UEngine, UObject)
	TObjectPtr<UMaterial> VertexColorMaterial;
	TObjectPtr<UGameViewportClient> GameViewport;
};
extern UEngine* GEngine;
