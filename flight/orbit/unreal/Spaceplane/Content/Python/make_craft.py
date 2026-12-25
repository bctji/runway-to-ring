# make_craft.py - in the editor, once: the craft's paint made into textures and materials, in /Spaceplane/Craft, where the plugin looks for them
# (Private/SpaceplaneShapes.cpp). Until it has been run the craft flies in plain colours. Run again, it makes them again.
#
#   UnrealEditor-Cmd.exe "C:\path\Project.uproject" -ExecutePythonScript="C:\path\Plugins\Spaceplane\Content\Python\make_craft.py"
#
# or, with the editor open, File > Execute Python Script. It wants the Python Editor Script Plugin and the Editor Scripting Utilities switched on
# in the project; the plugin itself does not, and a packaged game has neither. The pictures are looked for in the folder that the environment's
# SPACEPLANE_PAINT names, and then in Plugins/Spaceplane/Paint: copy the package's Craft/paint there.
#
# NEVER RUN: written from the 5.8 pages of the Python API, and read by a checker that knows no more of the editor than its author does. What each
# call is from: https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/MaterialEditingLibrary?application_version=5.8 and its
# neighbours AssetTools, AssetImportTask, EditorAssetLibrary, Texture2D, Material, MaterialExpressionCustom, CustomInput, MaterialFactoryNew. How that last is
# handed over, and the plain expression classes, are from memory. It stops at the first thing that is not as it should be, and says what. MIT.

import os

import unreal

FOLDER = '/Spaceplane/Craft'
PICTURES = ['skin-colour', 'skin-normal', 'skin-shade-rough-metal', 'works-colour', 'works-normal', 'works-shade-rough-metal', 'works-glow', 'screens']

assets = unreal.EditorAssetLibrary
materials = unreal.MaterialEditingLibrary
tools = unreal.AssetToolsHelpers.get_asset_tools()


def stop(why):
    unreal.log_error('make_craft: ' + why)
    raise RuntimeError(why)


def paint_folder():
    here = os.path.dirname(os.path.abspath(__file__))
    tried = [os.environ.get('SPACEPLANE_PAINT', ''), os.path.join(here, '..', '..', 'Paint')]
    for folder in tried:
        if folder and os.path.isfile(os.path.join(folder, PICTURES[0] + '.png')):
            return os.path.abspath(folder)
    stop('no pictures: there is no %s.png in %s. Copy Craft/paint of the package to Plugins/Spaceplane/Paint, or name its folder in SPACEPLANE_PAINT' % (PICTURES[0], ' or '.join(t for t in tried if t)))


def texture(folder, picture):
    """One picture, imported, and told what its numbers are."""
    name = 'T_Spaceplane_' + picture.replace('-', '_')
    task = unreal.AssetImportTask()
    task.set_editor_property('filename', os.path.join(folder, picture + '.png'))
    task.set_editor_property('destination_path', FOLDER)
    task.set_editor_property('destination_name', name)
    task.set_editor_property('automated', True)
    task.set_editor_property('replace_existing', True)
    task.set_editor_property('save', False)
    tools.import_asset_tasks([task])
    made = assets.load_asset('%s/%s' % (FOLDER, name))
    if not isinstance(made, unreal.Texture2D):
        stop('%s was not imported as a texture' % picture)
    if picture.endswith('normal'):   # the picture's green goes up, the engine's down
        made.set_editor_property('compression_settings', unreal.TextureCompressionSettings.TC_NORMALMAP)
        made.set_editor_property('srgb', False)
        made.set_editor_property('flip_green_channel', True)
    elif picture.endswith('shade-rough-metal'):   # three numbers, not a colour
        made.set_editor_property('compression_settings', unreal.TextureCompressionSettings.TC_MASKS)
        made.set_editor_property('srgb', False)
    else:
        made.set_editor_property('compression_settings', unreal.TextureCompressionSettings.TC_BC7)
        made.set_editor_property('srgb', True)
    assets.save_asset('%s/%s' % (FOLDER, name), only_if_is_dirty=False)
    return made


def material(kind):
    name = 'M_Spaceplane_' + kind
    if assets.does_asset_exist('%s/%s' % (FOLDER, name)):
        assets.delete_asset('%s/%s' % (FOLDER, name))
    made = tools.create_asset(name, FOLDER, unreal.Material, unreal.MaterialFactoryNew())
    if not made:
        stop('%s could not be made' % name)
    return made


def done(made):
    wrong = materials.recompile_material(made)
    if wrong:
        stop('%s does not compile: %s' % (made.get_name(), wrong))
    assets.save_loaded_asset(made, only_if_is_dirty=False)


def sample(made, picture, sampler, y):
    node = materials.create_material_expression(made, unreal.MaterialExpressionTextureSampleParameter2D, -700, y)
    node.set_editor_property('parameter_name', picture.get_name())
    node.set_editor_property('texture', picture)
    node.set_editor_property('sampler_type', sampler)
    return node


def number(made, name, value, y):
    node = materials.create_material_expression(made, unreal.MaterialExpressionScalarParameter, -700, y)
    node.set_editor_property('parameter_name', name)
    node.set_editor_property('default_value', value)
    return node


def colour(made, name, value, y):
    node = materials.create_material_expression(made, unreal.MaterialExpressionVectorParameter, -700, y)
    node.set_editor_property('parameter_name', name)
    node.set_editor_property('default_value', unreal.LinearColor(*value))
    return node


def times(made, a, from_a, b, from_b, y):
    node = materials.create_material_expression(made, unreal.MaterialExpressionMultiply, -300, y)
    join(a, from_a, node, 'A')
    join(b, from_b, node, 'B')
    return node


def join(a, output, b, into):
    if not materials.connect_material_expressions(a, output, b, into):
        stop('%s of %s would not go into %s' % (output or 'the result', a.get_name(), into))


def give(node, output, to):
    if not materials.connect_material_property(node, output, to):
        stop('%s of %s would not go into %s' % (output or 'the result', node.get_name(), to))


def painted(kind, sheet, pictures, glows):
    """The three pictures of a sheet on a surface; with glows, the sheet's light as well, by a brightness and a tint that the craft sets."""
    P, S = unreal.MaterialProperty, unreal.MaterialSamplerType
    made = material(kind)
    give(sample(made, pictures[sheet + '-colour'], S.SAMPLERTYPE_COLOR, -400), 'RGB', P.MP_BASE_COLOR)
    give(sample(made, pictures[sheet + '-normal'], S.SAMPLERTYPE_NORMAL, 0), 'RGB', P.MP_NORMAL)
    three = sample(made, pictures[sheet + '-shade-rough-metal'], S.SAMPLERTYPE_MASKS, 400)
    give(three, 'R', P.MP_AMBIENT_OCCLUSION)
    give(three, 'G', P.MP_ROUGHNESS)
    give(three, 'B', P.MP_METALLIC)
    if glows:
        light = times(made, sample(made, pictures['works-glow'], S.SAMPLERTYPE_COLOR, 800), 'RGB', number(made, 'Bright', 0.0, 1000), '', 800)
        give(times(made, light, '', colour(made, 'Tint', (1.0, 1.0, 1.0, 1.0), 1200), '', 1000), '', P.MP_EMISSIVE_COLOR)
    done(made)


def screens(pictures):
    P, S = unreal.MaterialProperty, unreal.MaterialSamplerType
    made = material('screens')
    give(colour(made, 'Face', (0.012, 0.012, 0.012, 1.0), -400), '', P.MP_BASE_COLOR)
    give(number(made, 'Rough', 0.18, 0), '', P.MP_ROUGHNESS)
    give(times(made, sample(made, pictures['screens'], S.SAMPLERTYPE_COLOR, 400), 'RGB', number(made, 'Bright', 1.5, 600), '', 400), '', P.MP_EMISSIVE_COLOR)
    done(made)


def glass():
    P = unreal.MaterialProperty
    made = material('glass')
    made.set_editor_property('blend_mode', unreal.BlendMode.BLEND_TRANSLUCENT)
    give(colour(made, 'Tinted', (0.003, 0.005, 0.007, 1.0), -400), '', P.MP_BASE_COLOR)
    give(number(made, 'Rough', 0.04, 0), '', P.MP_ROUGHNESS)
    give(number(made, 'Dark', 0.55, 200), '', P.MP_OPACITY)
    done(made)


# The plume on its cone, a metre long and a metre in radius before it is stretched: u goes round it, v along it from the mouth. Brightest where it is
# looked through longest, which is its middle; the shocks stand in it where the pressure at the nozzle is not the air's (Ideas/, the plume by pressure).
FIRE = '''
float s = saturate(UV.y);
float through = pow(abs(dot(normalize(N), normalize(V))), lerp(1.6, 0.8, Vacuum));
float fades = pow(1.0 - s, lerp(1.3, 2.4, Vacuum));
float shocks = 1.0 + Diamonds * 2.5 * pow(abs(cos(3.14159 * s / max(Spacing, 0.02))), 10.0) * exp(-3.0 * s);
float3 hot = float3(0.80, 0.90, 1.00), cool = float3(0.25, 0.42, 1.00);
return lerp(cool, hot, through * fades) * through * fades * shocks * Throttle * Bright;
'''


def plume():
    P = unreal.MaterialProperty
    made = material('plume')
    made.set_editor_property('blend_mode', unreal.BlendMode.BLEND_ADDITIVE)
    made.set_editor_property('shading_model', unreal.MaterialShadingModel.MSM_UNLIT)
    made.set_editor_property('two_sided', True)
    fire = materials.create_material_expression(made, unreal.MaterialExpressionCustom, -200, 0)
    inputs = {
        'UV': materials.create_material_expression(made, unreal.MaterialExpressionTextureCoordinate, -700, -400),
        'N': materials.create_material_expression(made, unreal.MaterialExpressionVertexNormalWS, -700, -200),
        'V': materials.create_material_expression(made, unreal.MaterialExpressionCameraVectorWS, -700, 0),
        'Throttle': number(made, 'Throttle', 1.0, 200),
        'Diamonds': number(made, 'Diamonds', 0.0, 300),
        'Spacing': number(made, 'Spacing', 0.2, 400),
        'Vacuum': number(made, 'Vacuum', 0.0, 500),
        'Bright': number(made, 'Bright', 12.0, 600),
    }
    wanted = []
    for name in inputs:
        one = unreal.CustomInput()
        one.set_editor_property('input_name', name)
        wanted.append(one)
    fire.set_editor_property('inputs', wanted)
    fire.set_editor_property('code', FIRE)
    fire.set_editor_property('output_type', unreal.CustomMaterialOutputType.CMOT_FLOAT3)
    for name, node in inputs.items():
        join(node, '', fire, name)
    give(fire, '', P.MP_EMISSIVE_COLOR)
    done(made)


def main():
    folder = paint_folder()
    unreal.log('make_craft: the pictures are in ' + folder)
    if not assets.does_directory_exist(FOLDER):
        assets.make_directory(FOLDER)
    pictures = {name: texture(folder, name) for name in PICTURES}
    painted('skin', 'skin', pictures, False)
    painted('works', 'works', pictures, False)
    painted('glow', 'works', pictures, True)
    screens(pictures)
    glass()
    plume()
    for kind in ('skin', 'works', 'glow', 'screens', 'glass', 'plume'):
        if not assets.does_asset_exist('%s/M_Spaceplane_%s' % (FOLDER, kind)):
            stop('M_Spaceplane_%s is not there after all' % kind)
    unreal.log('make_craft: done: 8 textures and 6 materials in ' + FOLDER + '. Fly it: the log will say "in its paint"')


if __name__ == '__main__':
    main()
