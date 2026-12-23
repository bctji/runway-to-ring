# The Unreal plugin's engine-free half, compiled and tested here, and its thin half checked as far as a machine without
# the engine can: flight/orbit/unreal/README.md says what each check shows and what it cannot. Brought in by
# flight/orbit/CMakeLists.txt; -DORBIT_UNREAL=OFF leaves it out. MIT.

option(ORBIT_UNREAL "Build and test the Unreal plugin's bridge" ON)
if(NOT ORBIT_UNREAL OR EMSCRIPTEN)   # it is a native program's: the page has a bridge of its own
  return()
endif()

set(RTR ${CMAKE_CURRENT_SOURCE_DIR}/RunwayToRing/Source/RunwayToRing)
find_package(Threads REQUIRED)

# The bridge as Unreal's build tool will compile it: no exceptions, no run-time types, every warning on.
file(GLOB RTR_BRIDGE CONFIGURE_DEPENDS ${RTR}/Private/Bridge/*.cpp)
add_library(rtr_bridge STATIC ${RTR_BRIDGE})
target_include_directories(rtr_bridge PUBLIC ${RTR}/Public)
target_link_libraries(rtr_bridge PUBLIC orbit_core Threads::Threads)
if(MSVC)
  target_compile_options(rtr_bridge PRIVATE /W4)
else()
  # -pedantic-errors: what only this compiler takes, Microsoft's will not, and it is not here to say so
  target_compile_options(rtr_bridge PRIVATE -Wall -Wextra -Wshadow -pedantic-errors -Wvla -fno-exceptions -fno-rtti)
endif()

# One test program for each part, its tests named in lines that read "// TEST: <name>", as the core's are.
foreach(part frames clock tape link desk effects shapes)
  set(src ${CMAKE_CURRENT_SOURCE_DIR}/test/test_${part}.cpp)
  if(NOT EXISTS ${src})
    continue()
  endif()
  add_executable(rtr_test_${part} ${src})
  target_link_libraries(rtr_test_${part} PRIVATE rtr_bridge)
  set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${src})
  file(STRINGS ${src} lines REGEX "^// TEST: [a-z0-9_]+$")
  foreach(line ${lines})
    string(REGEX REPLACE "^// TEST: " "" t "${line}")
    add_test(NAME unreal.${part}.${t} COMMAND rtr_test_${part} ${t})
  endforeach()
endforeach()
