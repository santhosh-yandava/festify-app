
package festify.dto;

public class UserResponse 
{

    private Long userId;

    private String username;

    private String email;

    private String mobile;

    public UserResponse() {

    }

    public UserResponse(Long userId, String username, String email, String mobile) {

        this.userId = userId;

        this.username = username;

        this.email = email;

        this.mobile = mobile;

    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getMobile() {
        return mobile;
    }

    public void setMobile(String mobile) {
        this.mobile = mobile;
    }
}
