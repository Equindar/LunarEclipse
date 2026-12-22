try {
  process.loadEnvFile('.env')
} catch {
  // Optional: Ignorieren, falls die Datei z. B. in der CI nicht existiert
}
