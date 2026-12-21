package festify.dto;

import java.util.List;

public class CreateGroupRequest {

    private String groupName;
    private List<Long> memberIds;

    public CreateGroupRequest() {
    }

    public CreateGroupRequest(String groupName, List<Long> memberIds) {
        this.groupName = groupName;
        this.memberIds = memberIds;
    }

    public String getGroupName() {
        return groupName;
    }

    public void setGroupName(String groupName) {
        this.groupName = groupName;
    }

    public List<Long> getMemberIds() {
        return memberIds;
    }

    public void setMemberIds(List<Long> memberIds) {
        this.memberIds = memberIds;
    }
}