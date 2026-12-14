package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	"github.com/jackc/pgx/v5/pgxpool"
	"manit-connect/internal/config"
	"manit-connect/internal/db"
	"manit-connect/internal/handlers"
	"manit-connect/internal/middleware"
	"manit-connect/internal/services"
	"manit-connect/internal/ws"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("config error: %v", err)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	pool, err := db.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database connection error: %v", err)
	}
	defer pool.Close()

	if err := db.Migrate(ctx, pool); err != nil {
		log.Fatalf("database migration error: %v", err)
	}

	var s3Svc *services.S3Service
	if cfg.AWSS3Bucket != "" {
		s3Svc, err = services.NewS3Service(ctx, cfg.AWSS3Bucket, cfg.AWSRegion, cfg.AWSAccessKeyID, cfg.AWSSecretAccessKey)
		if err != nil {
			log.Fatalf("s3 service error: %v", err)
		}
	}

	hub := ws.NewHub()
	go hub.Run(ctx)

	r := newRouter(cfg, pool, s3Svc, hub)

	srv := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      r,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		log.Printf("server listening on :%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server error: %v", err)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}

func newRouter(cfg *config.Config, pool *pgxpool.Pool, s3Svc *services.S3Service, hub *ws.Hub) http.Handler {
	r := chi.NewRouter()
	r.Use(chimw.RequestID)
	r.Use(chimw.RealIP)
	r.Use(chimw.Logger)
	r.Use(chimw.Recoverer)
	r.Use(middleware.CORS(cfg.FrontendURL))

	profileSvc := services.NewProfileService(pool)
	playgroundSvc := services.NewPlaygroundService(pool)
	dmSvc := services.NewDMService(pool)

	authHandler := handlers.NewAuthHandler(pool, profileSvc, cfg.JWTSecret, cfg.IsProd)
	profileHandler := handlers.NewProfileHandler(profileSvc, s3Svc)
	playgroundHandler := handlers.NewPlaygroundHandler(playgroundSvc, hub)
	dmHandler := handlers.NewDMHandler(dmSvc, hub)
	wsDispatcher := handlers.NewWSDispatcher(hub, playgroundSvc, dmSvc)

	r.Get("/ws", ws.ServeWS(hub, cfg.JWTSecret, cfg.FrontendURL, wsDispatcher))

	r.Route("/api", func(r chi.Router) {
		r.Get("/health", handlers.Health(pool))
		r.Get("/alumni", profileHandler.ListAlumni)
		r.Get("/profile/{id}", profileHandler.GetByID)
		r.Get("/playground/messages", playgroundHandler.ListMessages)

		r.Route("/auth", func(r chi.Router) {
			r.Post("/register", authHandler.Register)
			r.Post("/login", authHandler.Login)
			r.Post("/logout", authHandler.Logout)

			r.Group(func(r chi.Router) {
				r.Use(middleware.RequireAuth(cfg.JWTSecret))
				r.Get("/me", authHandler.Me)
			})
		})

		r.Group(func(r chi.Router) {
			r.Use(middleware.RequireAuth(cfg.JWTSecret))
			r.Put("/profile", profileHandler.Update)
			r.Post("/profile/avatar", profileHandler.UploadAvatar)

			r.Delete("/playground/messages/{id}", playgroundHandler.DeleteMessage)

			r.Post("/dm/requests", dmHandler.CreateRequest)
			r.Get("/dm/requests", dmHandler.ListRequests)
			r.Patch("/dm/requests/{id}", dmHandler.RespondRequest)
			r.Get("/dm/{requestId}/messages", dmHandler.ListMessages)
			r.Delete("/dm/{requestId}/messages/{id}", dmHandler.DeleteMessage)
		})
	})

	return r
}
