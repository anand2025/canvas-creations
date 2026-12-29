import time
from functools import wraps

def alru_cache(ttl: int = 300, max_size: int = 128):
    """
    Bounded asynchronous TTL cache decorator.
    Default TTL is 300 seconds (5 minutes), max 128 entries.
    """
    def decorator(func):
        cache = {}
        
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Create a simple hash key
            key = str(args) + str(kwargs)
            now = time.time()
            
            if key in cache:
                value, timestamp = cache[key]
                if now - timestamp < ttl:
                    return value
                else:
                    del cache[key]
            
            # Cache miss or expired: evict oldest entry if at capacity
            if len(cache) >= max_size:
                oldest_key = min(cache, key=lambda k: cache[k][1])
                del cache[oldest_key]
            result = await func(*args, **kwargs)
            cache[key] = (result, now)
            return result
            
        return wrapper
    return decorator
