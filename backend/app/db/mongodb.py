"""
MongoDB Atlas async database connection manager using Motor.
"""

import logging
from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import get_settings

logger = logging.getLogger("publichealth_ai.db.mongodb")
settings = get_settings()


class MongoManager:
    client: AsyncIOMotorClient = None
    db = None


mongo_manager = MongoManager()


async def connect_to_mongo():
    """Establish async connection to MongoDB Atlas."""
    try:
        masked_url = settings.mongodb_url.split("@")[-1] if "@" in settings.mongodb_url else settings.mongodb_url
        logger.info("Connecting to MongoDB Atlas at %s...", masked_url)

        ca_file = None
        try:
            import certifi
            ca_file = certifi.where()
        except ImportError:
            pass

        client_kwargs = {
            "serverSelectionTimeoutMS": 5000,
            "connectTimeoutMS": 5000,
            "socketTimeoutMS": 10000,
        }

        # Apply TLS CA File if connecting to Atlas or SSL/TLS enabled
        is_tls = "mongodb+srv://" in settings.mongodb_url or "tls=true" in settings.mongodb_url.lower() or "ssl=true" in settings.mongodb_url.lower()
        if is_tls and ca_file:
            client_kwargs["tlsCAFile"] = ca_file

        mongo_manager.client = AsyncIOMotorClient(
            settings.mongodb_url,
            **client_kwargs
        )
        mongo_manager.db = mongo_manager.client[settings.mongodb_db_name]
        logger.info("Connected to MongoDB Atlas database '%s'", settings.mongodb_db_name)
    except Exception as e:
        logger.warning("MongoDB Atlas connection warning: %s. Local fallback state active.", str(e))


async def close_mongo_connection():
    """Close active MongoDB client."""
    if mongo_manager.client:
        mongo_manager.client.close()
        logger.info("MongoDB Atlas connection closed.")


async def get_database():
    """Dependency helper to return database instance."""
    if mongo_manager.db is None and mongo_manager.client is None:
        await connect_to_mongo()
    return mongo_manager.db
