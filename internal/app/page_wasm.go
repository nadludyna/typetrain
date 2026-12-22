//go:build js && wasm

package app

import "net/http"

// registerPage does nothing on GitHub Pages: the page lies beside the program
// and asks it for /api/ only.
func registerPage(*http.ServeMux) {}
