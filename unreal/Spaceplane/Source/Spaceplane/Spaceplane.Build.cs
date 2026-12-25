// Spaceplane.Build.cs - how Unreal's build tool makes the plugin's one module: the flight core, the bridge with no engine in it, and
// the thin engine side. MIT.
//
// NOT YET COMPILED WITH UNREAL. Written from "Module Properties in Unreal Engine", 5.8:
// https://dev.epicgames.com/documentation/en-us/unreal-engine/module-properties-in-unreal-engine?application_version=5.8

using System;
using System.IO;
using UnrealBuildTool;

public class Spaceplane : ModuleRules
{
	public Spaceplane(ReadOnlyTargetRules Target) : base(Target)
	{
		// The core's flight is the same flight only where its arithmetic is done as written (Private/Core/CoreSource.h). The page gives the
		// condition: Precise "requires a private PCH (or NoPCHs, which is not recommended)". None at all also keeps the engine's macros out
		// of the core. No unity files either: they would run the core's files together, each with the names of the one before.
		FPSemantics = FPSemanticsMode.Precise;
		PCHUsage = PCHUsageMode.NoPCHs;
		bUseUnity = false;

		string CoreDir = Path.GetFullPath(Path.Combine(PluginDirectory, "Source", "ThirdParty", "OrbitCore"));
		if (!File.Exists(Path.Combine(CoreDir, "orbit_core.h")))
		{
			throw new Exception("Spaceplane: the flight core is not in " + CoreDir + ". The package's script puts it there; copy Flight/core to it.");
		}
		PublicIncludePaths.Add(CoreDir);   // Public/Bridge includes the core's headers
		foreach (string Source in Directory.GetFiles(CoreDir, "*.cpp"))
		{
			if (!File.Exists(Path.Combine(ModuleDirectory, "Private", "Core", "Core_" + Path.GetFileName(Source))))
			{
				throw new Exception("Spaceplane: the core has " + Path.GetFileName(Source) + ", and Private/Core has nothing that brings it in: a file of two includes, like its neighbours.");
			}
			ExternalDependencies.Add(Source);
		}

		PublicDependencyModuleNames.AddRange(new string[]
		{
			"Core",
			"CoreUObject",
			"Engine",
			"InputCore",
			"ProceduralMeshComponent",    // the craft, made from its file as the game runs
		});
		PrivateDependencyModuleNames.AddRange(new string[]
		{
			"ApplicationCore",            // ICursor, which IInputProcessor is given
			"Projects",                   // IPluginManager: where the plugin's Shapes folder is
			"Slate",                      // the keys, taken before the game hears them
			"SlateCore",                  // the display
		});

		// The craft is read as a file, so a packaged game has to be given it as one.
		string Shapes = Path.Combine(PluginDirectory, "Shapes");
		if (Directory.Exists(Shapes))
		{
			foreach (string Shape in Directory.GetFiles(Shapes, "*.glb"))
			{
				RuntimeDependencies.Add(Shape);
			}
		}
	}
}
