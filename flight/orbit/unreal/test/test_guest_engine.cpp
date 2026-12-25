// The guest plugin (Spaceplane/) played in the stand-ins for the engine (mock/): somebody else's game, with a pawn, an eye, a cursor
// and keys of its own, lets the spaceplane in and has everything back afterwards. What passes here says that the plugin does what it
// means to with an engine that is as these stand-ins have it; it says nothing about Unreal. MIT.
//
// TEST: it_comes_and_goes_and_leaves_no_trace
// TEST: the_keys_are_its_own_while_it_flies
// TEST: it_lies_true_on_any_earth
// TEST: the_eye_stays_over_the_hosts_ground
// TEST: what_cannot_be_is_said_and_nothing_is_taken
// TEST: the_console_begins_and_ends_it
// TEST: its_paint_is_used_once_it_is_made
// TEST: the_host_hears_of_mach_one

#include "Mock.h"

#include "Camera/CameraComponent.h"
#include "CoreGlobals.h"
#include "Engine/Console.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Framework/Application/SlateApplication.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "HAL/IConsoleManager.h"
#include "HAL/RunnableThread.h"
#include "Input/Events.h"
#include "Materials/Material.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"
#include "Rendering/DrawElements.h"
#include "Widgets/SViewport.h"

#include "Bridge/Earth.h"
#include "Bridge/Frames.h"
#include "Spaceplane.h"
#include "SpaceplaneSubsystem.h"
#include "check.h"

#include <chrono>
#include <cstdlib>
#include <filesystem>
#include <thread>

using rtr::Vec3;

namespace {

// a host's own game: its player looks out of a pawn of its own, with the cursor shown
struct Host {
    UWorld* World = new UWorld;
    APlayerController* Player = nullptr;
    APawn* Pawn = nullptr;
    USpaceplaneSubsystem* Door = nullptr;
    int Heard = 0;            // keys that reached it
    explicit Host(EWorldType::Type Type = EWorldType::Game) {
        if (!GEngine) { GEngine = new UEngine; GEngine->VertexColorMaterial = new UMaterial; }
        UGameViewportClient* Picture = new UGameViewportClient;
        Picture->ViewportConsole = new UConsole;
        GEngine->GameViewport = Picture;
        FSlateApplication::Get().MockViewport = MakeShared<SViewport>();
        World->WorldType = Type;
        World->MockPicture = Picture;
        Player = static_cast<APlayerController*>(World->MockSpawn(APlayerController::StaticClass(), FTransform::Identity));
        World->MockPlayer = Player;
        Pawn = static_cast<APawn*>(World->MockSpawn(APawn::StaticClass(), FTransform::Identity));
        Player->Pawn = Pawn;
        Player->SetViewTarget(Pawn, FViewTargetTransitionParams());
        Player->bShowMouseCursor = true;
        if (static_cast<UWorldSubsystem*>(USpaceplaneSubsystem::StaticClass()->GetDefaultObject())->MockSupports(Type)) {
            Door = static_cast<USpaceplaneSubsystem*>(USpaceplaneSubsystem::StaticClass()->Make());
            Door->Outer = World;
            World->Subsystems.push_back(Door);
            FSubsystemCollectionBase Collection;
            Door->Initialize(Collection);
        }
        World->MockBeginPlay();
    }
    ~Host() { if (Door) Door->Deinitialize(); }
    ASpaceplane* craft() const { return Door->GetCraft(); }
    void frame(float dt = 1.0f / 60) { for (size_t i = 0; i < World->Actors.size(); ++i) if (World->Actors[i]->MockTicks()) World->Actors[i]->Tick(dt); }
    void frames(int n, float dt = 1.0f / 60) { for (int i = 0; i < n; ++i) { frame(dt); std::this_thread::sleep_for(std::chrono::microseconds(200)); } }
    bool begin(double lat, double lon, double hdg, double h, double v) {
        if (!Door->Begin(lat, lon, hdg, h, v)) return false;
        for (int i = 0; i < 400 && Player->GetViewTarget() != craft() && Door->IsFlying(); ++i) frames(1);
        return Door->IsFlying() && Player->GetViewTarget() == craft();
    }
    // a key as the machine gives it: first to whoever is before the game, then, if none of them kept it, to the game
    bool key(const FKey& k, bool down, bool alt = false, bool repeat = false) {
        FKeyEvent e;
        e.Key = k; e.bAlt = alt; e.bRepeat = repeat;
        bool kept = false;
        for (const TSharedPtr<IInputProcessor>& p : FSlateApplication::Get().MockFirst) kept = kept || (down ? p->HandleKeyDownEvent(FSlateApplication::Get(), e) : p->HandleKeyUpEvent(FSlateApplication::Get(), e));
        if (!kept) ++Heard;
        return kept;
    }
    void tap(const FKey& k) { key(k, true); frames(2); key(k, false); frames(2); }
    std::string painted(FSlateWindowElementList* list) const {
        std::string all;
        for (const std::shared_ptr<SWidget>& w : World->MockPicture->MockOver) { FGeometry g; g.Size = FVector2f(1600, 900); w->Paint(FPaintArgs(), g, FSlateRect(), *list, 0, FWidgetStyle(), true); }
        for (const auto& s : list->Said) all += std::string(TCHAR_TO_UTF8(s.Text.c_str())) + "\n";
        return all;
    }
};
Vec3 of(const FVector& v) { return {v.X, v.Y, v.Z}; }
int errors() { int n = 0; for (const Mock::FLine& l : Mock::Log()) n += l.Verbosity <= ELogVerbosity::Error; return n; }

void itComesAndGoesAndLeavesNoTrace() {
    Host h;
    CHECK(h.Door && !h.Door->IsFlying() && !h.craft(), "it is there before anybody asked for it");
    int begun = 0, left = 0;
    for (int turn = 0; turn < 2; ++turn) {
        CHECK(h.begin(46.5, 8, 40, 5000, 220), "it does not begin: %s", h.craft() ? TCHAR_TO_UTF8(*h.craft()->GetWhyNot()) : "no craft");
        ASpaceplane* c = h.craft();
        if (turn == 0) {
            c->OnBegun.AddLambda([&] { ++begun; });
            c->OnLeft.AddLambda([&] { ++left; });
        }
        CHECK(!h.Player->bShowMouseCursor && !c->bMockHidden && FSlateApplication::Get().MockFirst.Num() == 1 && h.World->MockPicture->MockOver.size() == 1, "it has not the eye, the keys and its display");
        CHECK(h.Player->GetPawn() == h.Pawn, "it has possessed the player");
        FSlateWindowElementList first;
        h.painted(&first);   // it learns how large the picture is by being painted, and is laid out for that from then on
        h.frames(120);
        const FVector p = c->GetPlace();
        CHECK(std::fabs(p.Z - 5000) < 60 && std::fabs(p.X - 46.5) < 0.05, "it is at %.3f %.3f, %.0f m", p.X, p.Y, p.Z);
        FSlateWindowElementList list;
        const std::string words = h.painted(&list);
        CHECK(list.Lines > 10 && words.find("SPEED") != std::string::npos && words.find("HAND") != std::string::npos, "the display has %d lines and: %s", list.Lines, words.c_str());
        for (const auto& s : list.Said) CHECK(s.X > -50 && s.X < 1600 && s.Y >= 0 && s.Y < 900, "words off the picture at %.0f, %.0f", s.X, s.Y);
        h.Door->End();
        CHECK(left == turn + 1 && begun == turn && !h.Door->IsFlying(), "it has left %d times, and begun %d since it was listened to", left, begun);
        CHECK(h.Player->GetViewTarget() == h.Pawn && h.Player->bShowMouseCursor && FSlateApplication::Get().MockFirst.Num() == 0 && h.World->MockPicture->MockOver.empty() && c->bMockHidden && !c->MockTicks(), "something was not given back");
        h.Door->End();   // twice is as good as once
        CHECK(left == turn + 1, "left twice");
    }
    CHECK(h.World->Actors.size() == 3, "%zu things in the host's world: the player, the pawn and one craft are three", h.World->Actors.size());
    // what the player looked at has gone in the meantime: they look out of their pawn
    AActor* other = static_cast<AActor*>(h.World->MockSpawn(AActor::StaticClass(), FTransform::Identity));
    h.Player->SetViewTarget(other, FViewTargetTransitionParams());
    CHECK(h.begin(46.5, 8, 40, 5000, 220), "not a third time");
    Mock::Gone().push_back(other);
    h.Door->End();
    CHECK(h.Player->GetViewTarget() == h.Pawn, "the player looks out of something that is gone");
    // the host took the eye for something of its own while the craft flew: that is not taken back
    CHECK(h.begin(46.5, 8, 40, 5000, 220), "not a fourth time");
    AActor* mine = static_cast<AActor*>(h.World->MockSpawn(AActor::StaticClass(), FTransform::Identity));
    h.Player->SetViewTarget(mine, FViewTargetTransitionParams());
    h.Door->End();
    CHECK(h.Player->GetViewTarget() == mine, "the host's own choice of view was undone");
    // and the world ends under it
    CHECK(h.begin(46.5, 8, 40, 5000, 220), "not a fifth time");
    h.craft()->MockEndPlay();
    CHECK(!h.Door->IsFlying() && FSlateApplication::Get().MockFirst.Num() == 0, "the level ended and it still holds the keys");
    CHECK(errors() == 0, "%d errors in the log", errors());
}

void theKeysAreItsOwnWhileItFlies() {
    Host h;
    h.key(EKeys::W, true);
    h.key(EKeys::W, false);
    CHECK(h.Heard == 2, "the host does not hear its own keys");
    CHECK(h.begin(46.5, 8, 40, 5000, 220), "it does not begin");
    h.Heard = 0;
    rtr::Snapshot now;
    h.craft()->OnDrawn.AddLambda([&](const rtr::Picture&, const rtr::Snapshot& s) { now = s; });
    h.key(EKeys::S, true);
    for (int i = 0; i < 20; ++i) h.key(EKeys::S, true, false, true);   // held down, it says so again and again
    h.frames(180);
    CHECK(h.Heard == 0, "the host heard %d keys", h.Heard);
    CHECK(now.out[OC_PITCH_DEG] > 20, "S held for three seconds: the nose is at %.1f", now.out[OC_PITCH_DEG]);
    h.key(EKeys::S, false);
    h.frames(150);
    const double held = now.out[OC_G];
    CHECK(held < 2.5, "let go, it still pulls %.1f g", held);
    CHECK(now.out[OC_GEAR] < 0.5, "the wheels are down");
    h.tap(EKeys::G);
    h.frames(10);
    CHECK(now.out[OC_GEAR] > 0.5, "G does nothing");
    h.key(EKeys::LeftShift, true);
    h.tap(EKeys::G);
    h.key(EKeys::LeftShift, false);
    h.frames(5);
    CHECK(now.guard[OC_GUARD_ON] < 0.5 && now.out[OC_GEAR] > 0.5, "Shift-G does not switch the guard");
    // the pad's stick, and the mouse
    FAnalogInputEvent a;
    a.Key = EKeys::Gamepad_LeftX; a.Value = 1;
    for (const auto& p : FSlateApplication::Get().MockFirst) CHECK(p->HandleAnalogInputEvent(FSlateApplication::Get(), a), "the stick went by");
    const double bank = now.out[OC_ROLL_DEG];
    h.frames(30);
    CHECK(std::fabs(std::remainder(now.out[OC_ROLL_DEG] - bank, 360)) > 5, "the pad's stick does not roll it");
    a.Value = 0;
    for (const auto& p : FSlateApplication::Get().MockFirst) p->HandleAnalogInputEvent(FSlateApplication::Get(), a);
    h.frames(60);
    const FQuat before = h.craft()->Camera->GetComponentTransform().Rotation;
    FPointerEvent m;
    m.Delta = UE::Slate::FDeprecateVector2DResult(200, 0);
    for (const auto& p : FSlateApplication::Get().MockFirst) p->HandleMouseMoveEvent(FSlateApplication::Get(), m);
    h.frames(2);
    const FQuat after = h.craft()->Camera->GetComponentTransform().Rotation;
    CHECK(std::fabs(before.X * after.X + before.Y * after.Y + before.Z * after.Z + before.W * after.W) < 0.95, "the mouse does not turn the eye");
    // what is not ours goes by: Alt with anything, the console's key, and everything while the console is open
    h.Heard = 0;
    CHECK(!h.key(EKeys::F4, true, true) && !h.key(EKeys::Tilde, true) && h.Heard == 2, "Alt-F4 or the console's key was kept");
    h.key(EKeys::W, true);
    h.World->MockPicture->ViewportConsole->bMockOpen = true;
    CHECK(!h.key(EKeys::D, true), "a letter typed in the console flew the craft");
    h.frames(60);
    CHECK(std::fabs(now.out[OC_G]) < 3, "W went down before the console opened, and is held for ever");
    h.World->MockPicture->ViewportConsole->bMockOpen = false;
    // in the editor only the game's picture has them
    GIsEditor = true;
    CHECK(!h.key(EKeys::D, true), "a key typed elsewhere in the editor flew the craft");
    FSlateApplication::Get().MockViewport->bMockFocus = true;
    CHECK(h.key(EKeys::D, true), "with the picture in focus it does not hear");
    GIsEditor = false;
    h.key(EKeys::D, false);
    h.key(EKeys::Escape, true);
    h.frames(2);
    CHECK(!h.Door->IsFlying(), "Escape does not leave it");
    h.Heard = 0;
    h.key(EKeys::W, true);
    CHECK(h.Heard == 1, "the host's keys are not its own again");
}

// Whatever Earth it is laid on: the craft stands where the host has that place, its nose the way the heading goes there, its roof up.
void itLiesTrueOnAnyEarth() {
    const FQuat aslant(0.18257418583505536, 0.36514837167011072, 0.54772255750516607, 0.73029674334022143);
    struct { const char* name; FSpaceplaneEarth earth; } earths[] = {
        {"a map", FSpaceplaneEarth::Map(46.0, 7.0)},
        {"a ball far off, aslant", FSpaceplaneEarth::Ball(FVector(3e8, -2e8, 7e8), aslant, 6371000.0)},
        {"a small ball", FSpaceplaneEarth::Ball(FVector(0, 0, 0), FQuat(), 637100.0)},
    };
    for (const auto& each : earths) {
        // the host's functions undo each other, and its frames are true: a step north goes along -Y, a step east along X, up along Z
        for (const double lat : {-61.0, 0.0, 46.5}) for (const double lon : {-170.0, 8.0}) {
            if (each.earth.Where(each.earth.Place(lat, lon, 1200.0).GetLocation()).Equals(FVector(lat, lon, 1200.0), 1e-5) == false) CHECK(false, "%s: there and back is elsewhere", each.name);
            const FTransform t = each.earth.Place(lat, lon, 0.0);
            const auto way = [&](double a, double b, double c) { return rtr::unit(of(each.earth.Place(lat + a, lon + b, c).GetLocation() - t.GetLocation())); };
            const Vec3 x = of(t.GetRotation().RotateVector(FVector(1, 0, 0))), y = of(t.GetRotation().RotateVector(FVector(0, 1, 0))), z = of(t.GetRotation().RotateVector(FVector(0, 0, 1)));
            CHECK(rtr::dot(way(0, 1e-4, 0), x) > 1 - 1e-6 && rtr::dot(way(1e-4, 0, 0), y) < -1 + 1e-6 && rtr::dot(way(0, 0, 10), z) > 1 - 1e-9, "%s at %.0f %.0f: its frame is not true", each.name, lat, lon);
        }
        Host h;
        h.Door->SetEarth(each.earth);
        CHECK(h.begin(46.5, 8, 90, 3000, 220), "%s: it does not begin", each.name);
        rtr::Picture drawn;
        h.craft()->OnDrawn.AddLambda([&](const rtr::Picture& p, const rtr::Snapshot&) { drawn = p; });
        h.frames(30);
        const FTransform there = each.earth.Place(drawn.where.lat, drawn.where.lon, drawn.where.height), body = h.craft()->Body->GetComponentTransform(), eye = h.craft()->Camera->GetComponentTransform();
        CHECK(rtr::length(of(there.GetLocation() - body.GetLocation())) < 1, "%s: the craft is %.1f m from its place", each.name, rtr::length(of(there.GetLocation() - body.GetLocation())) / 100);
        const Vec3 nose = of(body.GetRotation().RotateVector(FVector(1, 0, 0))), roof = of(body.GetRotation().RotateVector(FVector(0, 0, 1)));
        CHECK(rtr::dot(nose, of(there.GetRotation().RotateVector(FVector(1, 0, 0)))) > 0.98 && rtr::dot(roof, of(there.GetRotation().RotateVector(FVector(0, 0, 1)))) > 0.98, "%s: bound east it points or lies another way", each.name);
        const Vec3 look = of(eye.GetRotation().RotateVector(FVector(1, 0, 0))), to = of(body.GetLocation() - eye.GetLocation());
        CHECK(rtr::length(to) > 5000 && rtr::length(to) < 7000 && rtr::dot(look, rtr::unit(to)) > 0.99, "%s: the eye is %.0f m off, or looks elsewhere", each.name, rtr::length(to) / 100);
    }
}

void theEyeStaysOverTheHostsGround() {
    Host h;
    // a plain 1,000 m up, found by lines let down on it, and a cliff behind the craft that the eye would be inside of
    int asked = 0;
    h.World->MockGround = [&](const FVector& from, const FVector& to, FVector* at) { ++asked; CHECK(from.Z > to.Z, "a line that goes up"); const double z = (from.X < -1500 ? 1250.0 : 1000.0) * 100; *at = FVector(from.X, from.Y, z); return true; };
    h.Door->SetEarth(FSpaceplaneEarth::Map(46.5, 8.0));
    CHECK(h.begin(46.5, 8, 90, 1120, 150), "it does not begin: %s", h.craft() ? TCHAR_TO_UTF8(*h.craft()->GetWhyNot()) : "");
    CHECK(asked > 50000, "the ground was asked for at %d places", asked);
    const FVector eye = h.craft()->Camera->GetComponentTransform().GetLocation();
    const double under = eye.X < -1500 ? 1250 : 1000;
    CHECK(eye.Z / 100 >= under + 1.9, "the eye is at %.1f m, over ground at %.0f", eye.Z / 100, under);
    CHECK(eye.X < -1500, "the eye is not over the cliff: the test asks nothing");
    // and the core has that ground: with no speed it stands on it
    h.Door->End();
    h.World->MockGround = [](const FVector& from, const FVector&, FVector* at) { *at = FVector(from.X, from.Y, 1000.0 * 100); return true; };
    CHECK(h.begin(46.5, 8, 90, 0, 0), "it does not stand");
    h.frames(120);
    CHECK(std::fabs(h.craft()->GetPlace().Z - 1002.95) < 0.2, "it stands at %.2f m", h.craft()->GetPlace().Z);
}

void whatCannotBeIsSaidAndNothingIsTaken() {
    Host h;
    CHECK(!h.Door->Begin(NAN, 8, 0, 3000, 200) && !h.Door->IsFlying(), "taken: a latitude that is no number");
    CHECK(h.Door->Begin(46.5, 8, 0, 3000, 20), "asked for, it is found out only by the core");
    h.frames(200);
    CHECK(!h.Door->IsFlying() && !h.craft()->GetWhyNot().IsEmpty() && h.Player->GetViewTarget() == h.Pawn && FSlateApplication::Get().MockFirst.Num() == 0, "level at 20 m/s: it flies, or has taken something");
    FRunnableThread::bMockNone = true;
    h.Door->Begin(46.5, 8, 0, 3000, 200);
    h.frames(200);
    CHECK(!h.Door->IsFlying() && h.craft()->GetWhyNot().Contains(TEXT("thread")), "with no thread to be had: %s", TCHAR_TO_UTF8(*h.craft()->GetWhyNot()));
    FRunnableThread::bMockNone = false;
    CHECK(h.begin(46.5, 8, 0, 3000, 200), "and after all that it does not fly");
    h.World->MockPlayer = nullptr;
    h.Door->End();
    CHECK(!h.Door->Begin(46.5, 8, 0, 3000, 200) && h.craft()->GetWhyNot().Contains(TEXT("nobody")), "with no player");
    Host editor(EWorldType::Editor);
    CHECK(!editor.Door, "it is in the editor's own world");
}

void theConsoleBeginsAndEndsIt() {
    Host h;
    h.Player->MockEye = FVector(120000, -340000, 250000);   // 2,500 m up, looking north and down
    h.Player->MockLook = FRotator(-20, -90, 0);
    const auto run = [&](const TCHAR* what, TArray<FString> args) { MockCommands()[what](args, h.World); };
    run(TEXT("Spaceplane.Fly"), {});
    h.frames(200);
    CHECK(h.Door->IsFlying(), "it does not fly");
    const FVector at = h.craft()->Body->GetComponentTransform().GetLocation();
    CHECK(std::fabs(at.X - 120000) < 1e5 && std::fabs(at.Y + 340000) < 1.5e5 && std::fabs(at.Z - 250000) < 2e4, "it is not where the player looked from: %.0f %.0f %.0f", at.X / 100, at.Y / 100, at.Z / 100);
    const FVector nose = h.craft()->Body->GetComponentTransform().GetRotation().RotateVector(FVector(1, 0, 0));
    CHECK(nose.Y < -0.95, "it does not go the way the player looked: %.2f %.2f %.2f", nose.X, nose.Y, nose.Z);   // -Y is north
    run(TEXT("Spaceplane.Leave"), {});
    CHECK(!h.Door->IsFlying(), "it does not leave");
    run(TEXT("Spaceplane.Fly"), {FString(TEXT("-33.9")), FString(TEXT("151.2")), FString(TEXT("270")), FString(TEXT("900")), FString(TEXT("180"))});
    h.frames(200);
    CHECK(h.Door->IsFlying() && std::fabs(h.craft()->GetPlace().X + 33.9) < 0.1 && std::fabs(h.craft()->GetPlace().Z - 900) < 60, "not where it was told: %.2f, %.0f m", h.craft()->GetPlace().X, h.craft()->GetPlace().Z);
}

void itsPaintIsUsedOnceItIsMade() {
    for (const bool painted : {false, true}) {
        Mock::bPainted = painted;
        Host h;
        CHECK(h.begin(46.5, 8, 0, 3000, 200), "it does not begin");
        ASpaceplane* c = h.craft();
        size_t sections = 0, triangles = 0, tangents = 0;
        for (const TObjectPtr<UProceduralMeshComponent>& p : c->Parts) for (const auto& s : p->Sections) { ++sections; triangles += (size_t)s.Triangles.Num() / 3; tangents += (size_t)s.Tangents.Num(); }
        std::printf("  %s: %zu sections, %zu triangles, %zu tangents\n", painted ? "in its paint" : "in plain colours", sections, triangles, tangents);
        const bool file = std::filesystem::exists(Mock::PluginDir + "/Shapes/craft.glb");   // made where three.js is installed (unreal.guest_shapes)
        CHECK(sections >= (file ? 50u : 3u) && triangles > (file ? 9000u : 1000u) && (!file || tangents > 9000), "%zu sections, %zu triangles, %zu tangents", sections, triangles, tangents);
        for (const TObjectPtr<UProceduralMeshComponent>& p : c->Parts) { CHECK(p->MockCollides == ECollisionEnabled::NoCollision, "a part pushes the host's things about"); for (int32 i = 0; i < (int32)p->Sections.size(); ++i) CHECK(p->GetMaterial(i) != nullptr, "a section with nothing on it"); }
        h.key(EKeys::Z, true);
        h.frames(90);
        bool glows = false;
        for (const TObjectPtr<UProceduralMeshComponent>& p : c->Parts) for (UMaterialInterface* m : p->Materials) if (UMaterialInstanceDynamic* d = Cast<UMaterialInstanceDynamic>(m)) { const auto it = d->Scalars.find(FName(TEXT("Bright"))); glows = glows || (it != d->Scalars.end() && it->second > 5); }
        CHECK(glows == painted, "at full power the bells %s", glows ? "glow, with nothing to glow on them" : "do not glow");
        CHECK(c->LeftPlume->IsVisible() && c->LeftPlume->Scale.X > 3, "at full power there is no plume");
    }
    Mock::bPainted = false;
}

void theHostHearsOfMachOne() {
    Host h;
    CHECK(h.begin(46.5, 8, 0, 9000, 280), "it does not begin");
    int up = 0, down = 0;
    double sound = 0;
    h.craft()->OnMachOne.AddLambda([&](bool rising, double c, double) { ++(rising ? up : down); sound = c; });
    h.key(EKeys::Z, true);
    h.key(EKeys::Z, false);
    for (int i = 0; i < 60 * 30 && up == 0; ++i) h.frames(1);
    CHECK(up == 1 && std::fabs(sound - 303.8) < 3, "%d times up, the sound at %.1f m/s", up, sound);   // 9 km up: 229.7 K
    h.key(EKeys::X, true);
    for (int i = 0; i < 60 * 60 && down == 0; ++i) h.frames(1);
    std::printf("  through it, and back again: %d up, %d down\n", up, down);
    CHECK(down == 1, "back down through it %d times", down);
}

}   // namespace

int main(int argc, char** argv) {
    if (const char* dir = std::getenv("RTR_PLUGIN")) Mock::PluginDir = dir;
    static const check::Test TESTS[] = {
        {"it_comes_and_goes_and_leaves_no_trace", itComesAndGoesAndLeavesNoTrace},
        {"the_keys_are_its_own_while_it_flies", theKeysAreItsOwnWhileItFlies},
        {"it_lies_true_on_any_earth", itLiesTrueOnAnyEarth},
        {"the_eye_stays_over_the_hosts_ground", theEyeStaysOverTheHostsGround},
        {"what_cannot_be_is_said_and_nothing_is_taken", whatCannotBeIsSaidAndNothingIsTaken},
        {"the_console_begins_and_ends_it", theConsoleBeginsAndEndsIt},
        {"its_paint_is_used_once_it_is_made", itsPaintIsUsedOnceItIsMade},
        {"the_host_hears_of_mach_one", theHostHearsOfMachOne},
    };
    return check::main(TESTS, argc, argv);
}
