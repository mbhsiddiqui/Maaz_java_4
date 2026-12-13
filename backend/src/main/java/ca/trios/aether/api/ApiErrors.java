package ca.trios.aether.api;

import ca.trios.aether.application.ArenaFailure;
import ca.trios.aether.application.ArenaViews;
import com.fasterxml.jackson.annotation.JsonInclude;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class ApiErrors extends ResponseEntityExceptionHandler {
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ErrorResponse(String code, String message, ArenaViews.BattleState battle) {}

    @ExceptionHandler(ArenaFailure.class)
    ResponseEntity<ErrorResponse> sessionFailure(ArenaFailure failure) {
        HttpStatus status = switch (failure.code()) {
            case INVALID_REQUEST -> HttpStatus.BAD_REQUEST;
            case SESSION_NOT_FOUND -> HttpStatus.NOT_FOUND;
            case CAPACITY_REACHED -> HttpStatus.TOO_MANY_REQUESTS;
            case STALE_REVISION, ACTION_ID_CONFLICT, BATTLE_FINISHED, BATTLE_IN_PROGRESS -> HttpStatus.CONFLICT;
        };
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON)
                .body(new ErrorResponse(failure.code().name(), failure.getMessage(), failure.battle()));
    }

    @ExceptionHandler(RequestLimits.LimitExceeded.class)
    ResponseEntity<ErrorResponse> requestLimit(RequestLimits.LimitExceeded failure) {
        return switch (failure) {
            case RequestLimits.BodyTooLarge ignored -> ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                    .body(new ErrorResponse("REQUEST_TOO_LARGE",
                            "Request body exceeds " + RequestLimits.MAX_BODY_BYTES + " bytes.", null));
            case RequestLimits.RateExceeded rate -> ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header(HttpHeaders.RETRY_AFTER, Long.toString(rate.retryAfterSeconds()))
                    .body(new ErrorResponse("RATE_LIMITED", "Too many requests. Try again shortly.", null));
        };
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception exception, Object body, HttpHeaders headers,
                                                            HttpStatusCode status, WebRequest request) {
        ErrorResponse error = switch (status.value()) {
            case 400 -> new ErrorResponse("INVALID_REQUEST", "Request fields or JSON are invalid.", null);
            case 404 -> new ErrorResponse("NOT_FOUND", "Endpoint not found.", null);
            case 405 -> new ErrorResponse("METHOD_NOT_ALLOWED", "Method not allowed for this endpoint.", null);
            case 406 -> new ErrorResponse("NOT_ACCEPTABLE", "This API returns application/json.", null);
            case 415 -> new ErrorResponse("UNSUPPORTED_MEDIA_TYPE", "Use application/json for request bodies.", null);
            default -> new ErrorResponse("REQUEST_FAILED", "The request could not be processed.", null);
        };
        // A 406 response also needs an explicit type so the rejected Accept header is not negotiated again.
        HttpHeaders responseHeaders = new HttpHeaders();
        responseHeaders.putAll(headers);
        responseHeaders.setContentType(MediaType.APPLICATION_JSON);
        return super.handleExceptionInternal(exception, error, responseHeaders, status, request);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ErrorResponse> unexpected(Exception exception) {
        logger.error("Unexpected API error", exception);
        return ResponseEntity.internalServerError().contentType(MediaType.APPLICATION_JSON)
                .body(new ErrorResponse("INTERNAL_ERROR", "The request could not be completed.", null));
    }
}
