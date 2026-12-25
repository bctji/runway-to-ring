// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

class SWidget;
class UConsole;

class UGameViewportClient : public UObject
{
	MOCK_CLASS(UGameViewportClient, UObject)
	virtual void AddViewportWidgetContent(TSharedRef<class SWidget> ViewportContent, const int32 ZOrder);
	virtual void RemoveViewportWidgetContent(TSharedRef<class SWidget> ViewportContent);
	TObjectPtr<UConsole> ViewportConsole;
	std::vector<std::shared_ptr<SWidget>> MockOver;
};
