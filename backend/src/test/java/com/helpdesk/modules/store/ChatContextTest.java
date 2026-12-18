package com.helpdesk.modules.store;

import org.junit.jupiter.api.Test;
import com.helpdesk.modules.store.StoreController.Product;
import static com.helpdesk.modules.store.ChatContext.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class ChatContextTest {
    private final Product old = mock(Product.class);
    private final Product viewing = mock(Product.class);

    @Test void timeLimitsAreInclusive() {
        assertThat(resolve("pin bao nhieu",IDLE-1,old,null,null,false,false).product()).isSameAs(old);
        assertThat(resolve("pin bao nhieu",IDLE,old,null,null,false,false).confirm()).isTrue();
        assertThat(resolve("may luc nay",END-1,old,null,null,false,false).product()).isSameAs(old);
        assertThat(resolve("may luc nay",END,old,null,null,false,false).product()).isNull();
        assertThat(resolve("tiep tuc",END,old,null,null,true,false).product()).isSameAs(old);
    }

    @Test void directReferencesOverrideEarlierTopicAndPoliciesDoNotRestoreIt() {
        assertThat(resolve("may nay",IDLE,old,viewing,null,false,false).product()).isSameAs(viewing);
        assertThat(resolve("gia",IDLE,old,null,viewing,false,false).product()).isSameAs(viewing);
        assertThat(resolve("chinh sach bao hanh",IDLE,old,viewing,null,false,false).product()).isNull();
        assertThat(resolve("may khac",100,old,viewing,null,false,false).product()).isNull();
    }
}
