package main

import (
	"encoding/json"
	"log"
	"math"
	"net/http"
	"os"
	"time"
)

type location struct {
	Lat       *float64 `json:"lat"`
	Lon       *float64 `json:"lon"`
	Timestamp string   `json:"timestamp"`
}

// Rough bounding box for Singapore; points outside are rejected.
const (
	sgMinLat, sgMaxLat = 1.13, 1.50
	sgMinLon, sgMaxLon = 103.55, 104.13
)

type svy21Response struct {
	SVY21 struct {
		Easting  float64 `json:"easting"`
		Northing float64 `json:"northing"`
	} `json:"svy21"`
}

func handleLocation(w http.ResponseWriter, r *http.Request) {
	var loc location
	if err := json.NewDecoder(r.Body).Decode(&loc); err != nil {
		http.Error(w, "invalid JSON", http.StatusBadRequest)
		return
	}
	if loc.Lat == nil || loc.Lon == nil {
		http.Error(w, "lat and lon are required", http.StatusBadRequest)
		return
	}
	lat, lon := *loc.Lat, *loc.Lon
	if lat < sgMinLat || lat > sgMaxLat || lon < sgMinLon || lon > sgMaxLon {
		http.Error(w, "location outside Singapore", http.StatusBadRequest)
		return
	}

	northing, easting := ToSVY21(lat, lon)
	log.Printf("received_at=%s lat=%f lon=%f svy21_easting=%.2f svy21_northing=%.2f client_timestamp=%q",
		time.Now().Format(time.RFC3339), lat, lon, easting, northing, loc.Timestamp)

	var resp svy21Response
	resp.SVY21.Easting = math.Round(easting*100) / 100
	resp.SVY21.Northing = math.Round(northing*100) / 100
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	if err := json.NewEncoder(w).Encode(resp); err != nil {
		log.Printf("write response: %v", err)
	}
}

func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Access-Control-Allow-Origin", "*")
		h.Set("Access-Control-Allow-Methods", "POST, OPTIONS")
		h.Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("POST /location", handleLocation)

	addr := ":" + port
	log.Printf("listening on %s", addr)
	log.Fatal(http.ListenAndServe(addr, cors(mux)))
}
