package main

import "math"

// SVY21 (EPSG:3414) projection parameters: a Transverse Mercator projection
// on the WGS84 ellipsoid.
const (
	svy21A      = 6378137.0         // semi-major axis (m)
	svy21F      = 1 / 298.257223563 // flattening
	svy21Lat0   = 1.0 + 22.0/60.0   // origin latitude: 1°22'N
	svy21Lon0   = 103.0 + 50.0/60.0 // origin longitude: 103°50'E
	svy21K0     = 1.0               // central meridian scale factor
	svy21FalseN = 38744.572         // false northing (m)
	svy21FalseE = 28001.642         // false easting (m)
)

// Derived ellipsoid constants.
var (
	svy21E2 = 2*svy21F - svy21F*svy21F // first eccentricity squared

	// Coefficients of the meridian distance series.
	svy21A0 = 1 - svy21E2/4 - 3*svy21E2*svy21E2/64 - 5*math.Pow(svy21E2, 3)/256
	svy21A2 = 3.0 / 8.0 * (svy21E2 + svy21E2*svy21E2/4 + 15*math.Pow(svy21E2, 3)/128)
	svy21A4 = 15.0 / 256.0 * (svy21E2*svy21E2 + 3*math.Pow(svy21E2, 3)/4)
	svy21A6 = 35 * math.Pow(svy21E2, 3) / 3072

	svy21M0 = meridianDistance(degToRad(svy21Lat0))
)

func degToRad(d float64) float64 { return d * math.Pi / 180 }

// meridianDistance returns the arc length along the meridian from the equator
// to latitude phi (radians).
func meridianDistance(phi float64) float64 {
	return svy21A * (svy21A0*phi -
		svy21A2*math.Sin(2*phi) +
		svy21A4*math.Sin(4*phi) -
		svy21A6*math.Sin(6*phi))
}

// ToSVY21 converts WGS84 latitude/longitude (degrees) to SVY21 grid
// coordinates (metres), using the Transverse Mercator forward series
// (as in the LINZ / Snyder formulation used by common SVY21 implementations).
func ToSVY21(lat, lon float64) (northing, easting float64) {
	phi := degToRad(lat)
	sinPhi, cosPhi := math.Sin(phi), math.Cos(phi)
	t := math.Tan(phi)
	t2, t4, t6 := t*t, math.Pow(t, 4), math.Pow(t, 6)

	// Radii of curvature in the meridian (rho) and prime vertical (nu).
	s := 1 - svy21E2*sinPhi*sinPhi
	rho := svy21A * (1 - svy21E2) / math.Pow(s, 1.5)
	nu := svy21A / math.Sqrt(s)
	psi := nu / rho
	psi2, psi3, psi4 := psi*psi, math.Pow(psi, 3), math.Pow(psi, 4)

	// Longitude difference from the central meridian, and powers.
	w := degToRad(lon - svy21Lon0)
	w2, w4, w6, w8 := w*w, math.Pow(w, 4), math.Pow(w, 6), math.Pow(w, 8)
	c := cosPhi
	c3, c5, c7 := math.Pow(c, 3), math.Pow(c, 5), math.Pow(c, 7)

	// Northing series.
	m := meridianDistance(phi)
	n1 := w2 / 2 * nu * sinPhi * c
	n2 := w4 / 24 * nu * sinPhi * c3 * (4*psi2 + psi - t2)
	n3 := w6 / 720 * nu * sinPhi * c5 *
		(8*psi4*(11-24*t2) - 28*psi3*(1-6*t2) + psi2*(1-32*t2) - psi*2*t2 + t4)
	n4 := w8 / 40320 * nu * sinPhi * c7 * (1385 - 3111*t2 + 543*t4 - t6)
	northing = svy21FalseN + svy21K0*(m-svy21M0+n1+n2+n3+n4)

	// Easting series.
	e1 := w2 / 6 * c * c * (psi - t2)
	e2 := w4 / 120 * math.Pow(c, 4) *
		(4*psi3*(1-6*t2) + psi2*(1+8*t2) - psi*2*t2 + t4)
	e3 := w6 / 5040 * math.Pow(c, 6) * (61 - 479*t2 + 179*t4 - t6)
	easting = svy21FalseE + svy21K0*nu*w*c*(1+e1+e2+e3)

	return northing, easting
}
