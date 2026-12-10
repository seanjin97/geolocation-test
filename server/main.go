package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"
)

type location struct {
	Lat       *float64 `json:"lat"`
	Lon       *float64 `json:"lon"`
	Accuracy  *float64 `json:"accuracy"`
	Timestamp string   `json:"timestamp"`
}

// Rough bounding box for Singapore; points outside are rejected.
const (
	sgMinLat, sgMaxLat = 1.13, 1.50
	sgMinLon, sgMaxLon = 103.55, 104.13
)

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

	// %v prints the shortest representation that round-trips, so raw WGS84 values are logged losslessly.
	accuracy := "null"
	if loc.Accuracy != nil {
		accuracy = fmt.Sprint(*loc.Accuracy)
	}
	log.Printf("received_at=%s lat=%v lon=%v accuracy_m=%s client_timestamp=%q",
		time.Now().Format(time.RFC3339Nano), lat, lon, accuracy, loc.Timestamp)
	w.WriteHeader(http.StatusNoContent)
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
