# The core and what proves it, for whoever would rather have a project than a command line:
#
#   cmake -S . -B build -DCMAKE_BUILD_TYPE=Release && cmake --build build --config Release && ctest --test-dir build -C Release
#
cmake_minimum_required(VERSION 3.16)
project(spaceplane_core CXX)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Release)
endif()
file(GLOB CORE ${CMAKE_CURRENT_SOURCE_DIR}/core/*.cpp)
add_library(spaceplane_core STATIC ${CORE})
target_include_directories(spaceplane_core PUBLIC core)
target_compile_features(spaceplane_core PUBLIC cxx_std_17)
# The arithmetic as it is written: a flight is the same flight only then.
if(MSVC)
  target_compile_options(spaceplane_core PUBLIC /fp:precise)
else()
  target_compile_options(spaceplane_core PUBLIC -ffp-contract=off)
endif()
add_executable(prove prove.cpp)
add_executable(first-flight first-flight.cpp)
add_executable(fly ../Proof/fly.cpp)
target_link_libraries(prove PRIVATE spaceplane_core)
target_link_libraries(first-flight PRIVATE spaceplane_core)
target_link_libraries(fly PRIVATE spaceplane_core)
enable_testing()
add_test(NAME prove COMMAND prove)
add_test(NAME first-flight COMMAND first-flight)
add_test(NAME fly-the-recorded-flights COMMAND fly ${CMAKE_CURRENT_SOURCE_DIR}/../Proof/flights)
