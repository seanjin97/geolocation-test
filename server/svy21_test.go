package main

import (
	"math"
	"testing"
)

// Reference values from pyproj: Transformer.from_crs(4326, 3414, always_xy=True).
func TestToSVY21(t *testing.T) {
	tests := []struct {
		name              string
		lat, lon          float64
		northing, easting float64
	}{
		{"origin", 1.366666667, 103.833333333, 38744.5720, 28001.6420},
		{"Marina Bay", 1.2834, 103.8607, 29537.3875, 31047.3264},
		{"Changi", 1.3644, 103.9915, 38494.5140, 45603.7387},
		{"Tuas", 1.32, 103.64, 33585.2469, 6485.5058},
		{"Woodlands", 1.4382, 103.7890, 46654.4140, 23068.0217},
	}
	const tol = 0.01 // metres
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			n, e := ToSVY21(tc.lat, tc.lon)
			if math.Abs(n-tc.northing) > tol || math.Abs(e-tc.easting) > tol {
				t.Errorf("ToSVY21(%v, %v) = (N %.4f, E %.4f), want (N %.4f, E %.4f)",
					tc.lat, tc.lon, n, e, tc.northing, tc.easting)
			}
		})
	}
}
