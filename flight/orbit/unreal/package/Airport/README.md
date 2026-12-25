# The airport

KDFW, where this craft's own flights begin, for a host that has an Earth but not this field on it: its @RUNWAYS@ runways with their paint and their @LIGHTS@ lights, its taxiways and aprons, its @TERMINALS@ terminals and @TOWERS@ towers. You need none of it to fly: the craft begins anywhere.

| file | what it is |
|---|---|
| `kdfw.glb` | all of it as a model, true to size: a mesh for each surface, a node for each terminal and each tower. Metres, x east, y up, z south; its origin is the threshold end of runway 17C, where the craft stands |
| `kdfw-layout.json` | the same as numbers: every strip of paint, light and wall in metres east and north of that point, and in degrees |
| `kdfw-lights.csv` | the lights, one to a line: where, which colour each way, how large, how often they flash |
| `kdfw.json` | the data it is all worked out from: each runway's two ends, the terminals' outlines, the towers, in degrees |

**To lay it on your Earth:** its origin at 32.91569901 N, 97.02600098 W, x along your east there, and its y up; for Unreal as with the craft, (X, Y, Z) = 100 (x, z, y), which is X east, Y south, Z up. It is a flat plane eight kilometres wide and the Earth is not: the ground is 0.3 m under it two kilometres from the origin and 2 m at five. Drape it on your terrain, or lower each point by (east² + north²) / 12,742,000 m. **To stand the craft on 17C:** `Spaceplane.Fly 32.91569901 -97.02600098 180.3 0 0`. The guard and the
wheels go by the height that *you* give there (`SpaceplaneEarth.h`, `Ground`): if your terrain has the field at its real 185 m, the craft stands at 185 m.

The numbers are from public-domain sources: OurAirports for the runways' ends, the FAA's airport diagram and its circulars on markings and lights. The heights of the buildings and the taxiways' courses are this project's own estimates. Not for navigation.
