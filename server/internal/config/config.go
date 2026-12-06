package config

import (
	"fmt"
	"os"
)

type Config struct {
	DatabaseURL string
	HTTPAddr    string
	SecretKey   string
}

// Load 는 환경변수만 읽는다. 설정 파일 형식을 하나 더 만들 이유가 아직 없다.
func Load() (Config, error) {
	c := Config{
		DatabaseURL: os.Getenv("DATABASE_URL"),
		HTTPAddr:    envOr("HTTP_ADDR", ":8080"),
		SecretKey:   os.Getenv("SECRET_KEY"),
	}
	if c.DatabaseURL == "" {
		return c, fmt.Errorf("DATABASE_URL 이 비어 있다. .env.example 을 .env 로 복사했는지 확인하라")
	}
	return c, nil
}

func envOr(k, fallback string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return fallback
}
